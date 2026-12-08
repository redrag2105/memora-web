import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export const ACCOUNT_SESSION_COOKIE = "memora_account_session";
const cookieBudget = 3800;
const cipherName = "aes-256-gcm";
const version = "v1";
const context = Buffer.from(`${ACCOUNT_SESSION_COOKIE}:${version}`);
const cookieName = /^[A-Za-z0-9!#$%&'*+.^_|~-]+$/;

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

export function encodeAccountSession(session: AccountSession, secret: Buffer): string {
  const plain = JSON.stringify(session);
  if (Buffer.byteLength(plain) > cookieBudget) throw new Error("The account session exceeds the browser cookie limit.");
  const nonce = randomBytes(12);
  const cipher = createCipheriv(cipherName, secret, nonce);
  cipher.setAAD(context);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const encoded = `${version}.${Buffer.concat([nonce, cipher.getAuthTag(), body]).toString("base64url")}`;
  if (encoded.length > cookieBudget) throw new Error("The account session exceeds the browser cookie limit.");
  return encoded;
}

export function decodeAccountSession(value: string | undefined, secret: Buffer, now = Date.now()): AccountSession | null {
  if (!value || value.length > cookieBudget || !value.startsWith(`${version}.`)) return null;
  const payload = value.slice(version.length + 1);
  if (!/^[A-Za-z0-9_-]+$/.test(payload)) return null;
  const decoded = Buffer.from(payload, "base64url");
  if (decoded.length <= 28 || decoded.toString("base64url") !== payload) return null;
  try {
    const cipher = createDecipheriv(cipherName, secret, decoded.subarray(0, 12));
    cipher.setAAD(context);
    cipher.setAuthTag(decoded.subarray(12, 28));
    const json = Buffer.concat([cipher.update(decoded.subarray(28)), cipher.final()]).toString("utf8");
    const session: unknown = JSON.parse(json);
    return isAccountSessionCurrent(session, now) ? session : null;
  } catch {
    return null;
  }
}

export function readAccountSessionCookie(cookieHeader: string | null, secret: Buffer): AccountSession | null {
  const prefix = `${ACCOUNT_SESSION_COOKIE}=`;
  const cookie = cookieHeader?.split(";").map((entry) => entry.trim()).find((entry) => entry.startsWith(prefix));
  return decodeAccountSession(cookie?.slice(prefix.length), secret);
}

export function accountSessionCookie(origin: string, secret: Buffer, session?: AccountSession) {
  const value = session ? encodeAccountSession(session, secret) : "";
  const maxAge = session ? Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000)) : 0;
  const secure = origin.startsWith("https:") ? "; Secure" : "";
  return `${ACCOUNT_SESSION_COOKIE}=${value}; Path=/api/account; Max-Age=${maxAge}; HttpOnly${secure}; SameSite=Lax`;
}
