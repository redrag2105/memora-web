import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import type { AccountUser } from "./upstream.ts";

export const ACCOUNT_SESSION_COOKIE = "memora_account_session";
export const ACCOUNT_PROFILE_COOKIE = "memora_account_profile";
const cookieBudget = 3800;
const cipherName = "aes-256-gcm";
const version = "v1";
const context = Buffer.from(`${ACCOUNT_SESSION_COOKIE}:${version}`);
const cookieName = /^[A-Za-z0-9!#$%&'*+.^_|~-]+$/;
const accountProfile = z.object({
  id: z.string().min(1), email: z.string().min(1), fullName: z.string(),
  emailVerifiedAt: z.string().optional(), phone: z.string().max(30).optional(),
  authProvider: z.enum(["LOCAL", "GOOGLE", "HYBRID"]).optional(),
});

export type UpstreamCookie = {
  name: string;
  value: string;
  path: string;
  httpOnly: boolean;
  expiresAt?: number;
};

export type AccountSession = {
  accessToken: string;
  accessExpiresAt: number;
  expiresAt: number;
  cookies: UpstreamCookie[];
};

export function isCookieValue(value: unknown): value is string {
  return typeof value === "string" && /^[\x21-\x7e]+$/.test(value) && !/[,;"\\]/.test(value);
}

export function isCookieName(value: unknown): value is string {
  return typeof value === "string" && cookieName.test(value);
}

export function isCookiePath(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("/") && /^[\x21-\x7e]+$/.test(value) && !value.includes(";");
}

export function cookieMatchesPath(cookiePath: string, requestPath: string): boolean {
  return requestPath === cookiePath ||
    (requestPath.startsWith(cookiePath) && (cookiePath.endsWith("/") || requestPath[cookiePath.length] === "/"));
}

function isUpstreamCookie(value: unknown): value is UpstreamCookie {
  if (!value || typeof value !== "object") return false;
  const { name, value: content, path, httpOnly, expiresAt } = value as Partial<UpstreamCookie>;
  return isCookieName(name) && isCookieValue(content) && isCookiePath(path) &&
    typeof httpOnly === "boolean" && (expiresAt === undefined || Number.isSafeInteger(expiresAt));
}

export function isAccountSessionCurrent(value: unknown, now = Date.now()): value is AccountSession {
  if (!value || typeof value !== "object") return false;
  const { accessToken, accessExpiresAt, expiresAt, cookies } = value as Partial<AccountSession>;
  return isCookieValue(accessToken) && typeof accessExpiresAt === "number" && Number.isSafeInteger(accessExpiresAt) &&
    typeof expiresAt === "number" && Number.isSafeInteger(expiresAt) && expiresAt > now &&
    Array.isArray(cookies) && cookies.every(isUpstreamCookie) &&
    cookies.some((cookie) => cookie.httpOnly && cookieMatchesPath(cookie.path, "/api/v1/auth/refresh") &&
      (cookie.expiresAt === undefined || cookie.expiresAt > now));
}

function sealCookie(data: unknown, secret: Buffer, associatedData: Buffer) {
  const plain = JSON.stringify(data);
  if (Buffer.byteLength(plain) > cookieBudget) return;
  const nonce = randomBytes(12);
  const cipher = createCipheriv(cipherName, secret, nonce);
  cipher.setAAD(associatedData);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const encoded = `${version}.${Buffer.concat([nonce, cipher.getAuthTag(), body]).toString("base64url")}`;
  if (encoded.length <= cookieBudget) return encoded;
}

function openCookie(value: string | undefined, secret: Buffer, associatedData: Buffer): unknown {
  if (!value || value.length > cookieBudget || !value.startsWith(`${version}.`)) return null;
  const payload = value.slice(version.length + 1);
  if (!/^[A-Za-z0-9_-]+$/.test(payload)) return null;
  const decoded = Buffer.from(payload, "base64url");
  if (decoded.length <= 28 || decoded.toString("base64url") !== payload) return null;
  try {
    const cipher = createDecipheriv(cipherName, secret, decoded.subarray(0, 12));
    cipher.setAAD(associatedData);
    cipher.setAuthTag(decoded.subarray(12, 28));
    const json = Buffer.concat([cipher.update(decoded.subarray(28)), cipher.final()]).toString("utf8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function encodeAccountSession(session: AccountSession, secret: Buffer): string {
  const encoded = sealCookie(session, secret, context);
  if (!encoded) throw new Error("The account session exceeds the browser cookie limit.");
  return encoded;
}

export function decodeAccountSession(value: string | undefined, secret: Buffer, now = Date.now()): AccountSession | null {
  const session = openCookie(value, secret, context);
  return isAccountSessionCurrent(session, now) ? session : null;
}

function cookieValue(cookieHeader: string | null, name: string) {
  const prefix = `${name}=`;
  return cookieHeader?.split(";").map((entry) => entry.trim()).find((entry) => entry.startsWith(prefix))?.slice(prefix.length);
}

export function hasAccountSessionCookies(cookieHeader: string | null) {
  return cookieValue(cookieHeader, ACCOUNT_SESSION_COOKIE) !== undefined ||
    cookieValue(cookieHeader, ACCOUNT_PROFILE_COOKIE) !== undefined;
}

export function readAccountSessionCookie(cookieHeader: string | null, secret: Buffer): AccountSession | null {
  return decodeAccountSession(cookieValue(cookieHeader, ACCOUNT_SESSION_COOKIE), secret);
}

function profileContext(baseUrl: string, session: AccountSession) {
  return createHash("sha256").update(JSON.stringify([
    ACCOUNT_PROFILE_COOKIE, version, baseUrl, session.accessToken, session.accessExpiresAt, session.expiresAt,
  ])).digest();
}

export function readAccountProfileCookie(cookieHeader: string | null, session: AccountSession, secret: Buffer, baseUrl: string) {
  const value = cookieValue(cookieHeader, ACCOUNT_PROFILE_COOKIE);
  if (!value || Math.min(session.accessExpiresAt, session.expiresAt) <= Date.now()) return;
  return accountProfile.safeParse(openCookie(value, secret, profileContext(baseUrl, session))).data;
}

function privateCookie(name: string, value: string, expiry: number, origin: string) {
  const maxAge = Math.max(0, Math.floor((expiry - Date.now()) / 1000));
  const secure = origin.startsWith("https:") ? "; Secure" : "";
  return `${name}=${value}; Path=/api/account; Max-Age=${maxAge}; HttpOnly${secure}; SameSite=Lax`;
}

export function accountProfileCookie(origin: string, secret: Buffer, baseUrl: string, session?: AccountSession, account?: AccountUser) {
  const value = session && account && sealCookie(account, secret, profileContext(baseUrl, session));
  return privateCookie(ACCOUNT_PROFILE_COOKIE, value ?? "", value && session ? Math.min(session.expiresAt, session.accessExpiresAt) : 0, origin);
}

export function accountSessionCookie(origin: string, secret: Buffer, session?: AccountSession) {
  const value = session ? encodeAccountSession(session, secret) : "";
  return privateCookie(ACCOUNT_SESSION_COOKIE, value, session?.expiresAt ?? 0, origin);
}
