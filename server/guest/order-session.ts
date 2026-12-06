import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";

const cookieName = "memora_guest_order_access";
const cookiePath = "/api/guest/orders";
const context = Buffer.from(`${cookieName}:v1`);
const challengePattern = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const accessPattern = z.string().regex(/^ga_[A-Za-z0-9_-]{43}$/);
const identity = z.uuid().transform((value) => value.toLowerCase());
const time = z.int().positive();
const session = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("challenge"), credential: challengePattern, expiresAt: time }),
  z.object({ kind: z.literal("access"), credential: accessPattern, expiresAt: time, identityId: identity.optional() }),
]);
type GuestOrderSession = z.infer<typeof session>;
export type GuestOrderAccess = Extract<GuestOrderSession, { kind: "access" }>;

const challengeOffer = z.object({
  statusCode: z.literal(202),
  data: z.object({ challengeId: challengePattern, expiresInSeconds: time.max(300) }),
});
const accessOffer = z.object({
  statusCode: z.literal(200),
  data: z.object({
    guestAccessToken: accessPattern, guestAccessExpiresInSeconds: time.max(86400),
    customerIdentityId: identity.optional().catch(undefined),
  }),
});

export function readGuestOrderChallenge(payload: unknown, now = Date.now()): GuestOrderSession {
  const { data } = challengeOffer.parse(payload);
  return { kind: "challenge", credential: data.challengeId, expiresAt: now + data.expiresInSeconds * 1000 };
}

export function readGuestOrderAccess(payload: unknown, now = Date.now()): GuestOrderSession {
  const { data } = accessOffer.parse(payload);
  return {
    kind: "access", credential: data.guestAccessToken, expiresAt: now + data.guestAccessExpiresInSeconds * 1000,
    ...(data.customerIdentityId && { identityId: data.customerIdentityId }),
  };
}

export function guestOrderCookie(record: GuestOrderSession | null, secret: Buffer, secure: boolean, now = Date.now()) {
  let value = "";
  let maxAge = 0;
  if (record && record.expiresAt > now) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", secret, nonce).setAAD(context);
    const bytes = Buffer.concat([cipher.update(JSON.stringify(record), "utf8"), cipher.final()]);
    value = Buffer.concat([nonce, cipher.getAuthTag(), bytes]).toString("base64url");
    maxAge = Math.floor((record.expiresAt - now) / 1000);
  }
  return `${cookieName}=${value}; Path=${cookiePath}; Max-Age=${maxAge}; HttpOnly${secure ? "; Secure" : ""}; SameSite=Lax`;
}

export function readGuestOrderSession(header: string | null, secret: Buffer, now = Date.now()) {
  const prefix = `${cookieName}=`;
  const cookies = header?.split(";").map((part) => part.trim()).filter((part) => part.startsWith(prefix));
  if (cookies?.length !== 1) return null;
  const encoded = cookies[0].slice(prefix.length);
  if (!/^[A-Za-z0-9_-]{1,320}$/.test(encoded)) return null;
  const bytes = Buffer.from(encoded, "base64url");
  if (bytes.length <= 28 || bytes.toString("base64url") !== encoded) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", secret, bytes.subarray(0, 12))
      .setAAD(context).setAuthTag(bytes.subarray(12, 28));
    const plaintext = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
    const record = session.parse(JSON.parse(plaintext));
    return record.expiresAt > now ? record : null;
  } catch {
    return null;
  }
}
