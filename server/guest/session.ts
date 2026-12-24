import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { z } from "zod";

export const GUEST_SESSION_COOKIE = "memora_guest_session";
const consultationClaimCookieName = "memora_consultation_claim";
const token = z.string().regex(/^gs_[A-Za-z0-9_-]{43}$/);
const actor = z.object({ token, expiresAt: z.int().positive() });

// An opaque browser cache scope. It cannot authorize a guest request.
export function guestCartSessionKey(session: z.infer<typeof actor>, secret: Buffer) {
  return createHmac("sha256", secret).update("memora:cart-cache:v1:").update(session.token).digest("hex");
}
const issued = z.object({
  statusCode: z.literal(201),
  data: z.object({ guestSessionToken: token, expiresAt: z.iso.datetime({ offset: true }) }),
});

export function readGuestSessionOffer(payload: unknown, now = Date.now()) {
  const { data } = issued.parse(payload);
  const session = { token: data.guestSessionToken, expiresAt: Date.parse(data.expiresAt) };
  if (session.expiresAt <= now) throw new Error("The guest session is already expired.");
  return actor.parse(session);
}

function sealSessionCookie(session: z.infer<typeof actor>, secret: Buffer, secure: boolean, now: number, name: string, path: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv).setAAD(Buffer.from(`${name}:v1`));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(session), "utf8"), cipher.final()]);
  const packet = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64url");
  const maxAge = Math.max(0, Math.floor((session.expiresAt - now) / 1000));
  return sessionCookie(name, path, packet, maxAge, secure);
}

function sessionCookie(name: string, path: string, packet: string, maxAge: number, secure: boolean) {
  return `${name}=${packet}; Path=${path}; Max-Age=${maxAge}; HttpOnly${secure ? "; Secure" : ""}; SameSite=Lax`;
}

export function guestSessionCookie(session: z.infer<typeof actor>, secret: Buffer, secure: boolean, now = Date.now()) {
  return sealSessionCookie(session, secret, secure, now, GUEST_SESSION_COOKIE, "/api/guest");
}

const consultationClaimPath = "/api/account/consultation/claim";
export function guestConsultationClaimCookie(session: z.infer<typeof actor> | null, secret: Buffer, secure: boolean, now = Date.now()) {
  if (!session) return sessionCookie(consultationClaimCookieName, consultationClaimPath, "", 0, secure);
  return sealSessionCookie({ ...session, expiresAt: Math.min(session.expiresAt, now + 45_000) },
    secret, secure, now, consultationClaimCookieName, consultationClaimPath);
}

function readSessionCookie(cookieHeader: string | null, secret: Buffer, now: number, name: string) {
  const prefix = name + "=";
  const matching = cookieHeader?.split(";").map((part) => part.trim()).filter((part) => part.startsWith(prefix));
  if (matching?.length !== 1) return null;
  const value = matching[0].slice(prefix.length);
  if (!/^[A-Za-z0-9_-]{1,240}$/.test(value)) return null;
  const packet = Buffer.from(value, "base64url");
  if (packet.length <= 28 || packet.toString("base64url") !== value) return null;
  try {
    const cipher = createDecipheriv("aes-256-gcm", secret, packet.subarray(0, 12))
      .setAAD(Buffer.from(`${name}:v1`)).setAuthTag(packet.subarray(12, 28));
    const plain = Buffer.concat([cipher.update(packet.subarray(28)), cipher.final()]);
    const session = actor.parse(JSON.parse(plain.toString("utf8")));
    return session.expiresAt > now ? session : null;
  } catch {
    return null;
  }
}

export function readGuestSession(cookieHeader: string | null, secret: Buffer, now = Date.now()) {
  return readSessionCookie(cookieHeader, secret, now, GUEST_SESSION_COOKIE);
}

export function readGuestConsultationClaim(cookieHeader: string | null, secret: Buffer, now = Date.now()) {
  return readSessionCookie(cookieHeader, secret, now, consultationClaimCookieName);
}
