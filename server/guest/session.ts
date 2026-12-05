import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";

export const GUEST_SESSION_COOKIE = "memora_guest_session";
const context = Buffer.from(`${GUEST_SESSION_COOKIE}:v1`);
const token = z.string().regex(/^gs_[A-Za-z0-9_-]{43}$/);
const actor = z.object({ token, expiresAt: z.int().positive() });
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

export function guestSessionCookie(session: z.infer<typeof actor>, secret: Buffer, secure: boolean, now = Date.now()) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv).setAAD(context);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(session), "utf8"), cipher.final()]);
  const packet = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64url");
  const maxAge = Math.max(0, Math.floor((session.expiresAt - now) / 1000));
  return `${GUEST_SESSION_COOKIE}=${packet}; Path=/api/guest; Max-Age=${maxAge}; HttpOnly${secure ? "; Secure" : ""}; SameSite=Lax`;
}

export function readGuestSession(cookieHeader: string | null, secret: Buffer, now = Date.now()) {
  const prefix = GUEST_SESSION_COOKIE + "=";
  const matching = cookieHeader?.split(";").map((part) => part.trim()).filter((part) => part.startsWith(prefix));
  if (matching?.length !== 1) return null;
  const value = matching[0].slice(prefix.length);
  if (!/^[A-Za-z0-9_-]{1,240}$/.test(value)) return null;
  const packet = Buffer.from(value, "base64url");
  if (packet.length <= 28 || packet.toString("base64url") !== value) return null;
  try {
    const cipher = createDecipheriv("aes-256-gcm", secret, packet.subarray(0, 12))
      .setAAD(context).setAuthTag(packet.subarray(12, 28));
    const plain = Buffer.concat([cipher.update(packet.subarray(28)), cipher.final()]);
    const session = actor.parse(JSON.parse(plain.toString("utf8")));
    return session.expiresAt > now ? session : null;
  } catch {
    return null;
  }
}
