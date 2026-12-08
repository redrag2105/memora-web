import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";
import { guestOrderLinkPath } from "../../lib/guest-order-link.ts";

const cookieName = "memora_guest_order_access";
const cookiePath = "/api/guest/orders";
const linkCookieName = "memora_guest_identity_link";
const challengePattern = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const accessPattern = z.string().regex(/^ga_[A-Za-z0-9_-]{43}$/);
const identity = z.uuid().transform((value) => value.toLowerCase());
const time = z.int().positive();
const email = z.email().max(320);
const checkoutBinding = z.string().regex(/^[a-f0-9]{64}$/);
const session = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("challenge"), credential: challengePattern, expiresAt: time, email: email.optional(),
    checkoutBinding: checkoutBinding.optional() }),
  z.object({ kind: z.literal("access"), credential: accessPattern, expiresAt: time, identityId: identity.optional(),
    checkout: z.object({ binding: checkoutBinding, email }).optional() }),
]);
const verifiedLink = z.object({ identityId: identity, guestProof: challengePattern, email, expiresAt: time });
type VerifiedLink = z.infer<typeof verifiedLink>;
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
const linkOffer = z.object({ statusCode: z.literal(200), data: z.object({
  customerIdentityId: identity, guestProof: challengePattern, expiresInSeconds: time.max(900),
}) });

export function readGuestOrderChallenge(payload: unknown, now = Date.now(), email?: string, checkoutBinding?: string) {
  const { data } = challengeOffer.parse(payload);
  return { kind: "challenge" as const, credential: data.challengeId, expiresAt: now + data.expiresInSeconds * 1000,
    ...(email && { email }), ...(checkoutBinding && { checkoutBinding }) };
}

export function readGuestOrderAccess(payload: unknown, now = Date.now()): GuestOrderSession {
  const { data } = accessOffer.parse(payload);
  return {
    kind: "access", credential: data.guestAccessToken, expiresAt: now + data.guestAccessExpiresInSeconds * 1000,
    ...(data.customerIdentityId && { identityId: data.customerIdentityId }),
  };
}

export function readGuestOrderLinkOffer(payload: unknown, email: string | undefined, now: number) {
  const offer = linkOffer.safeParse(payload).data?.data;
  if (!offer || !email) return null;
  return verifiedLink.parse({ identityId: offer.customerIdentityId, guestProof: offer.guestProof, email,
    expiresAt: now + offer.expiresInSeconds * 1000 });
}

function sealGuestCookie(name: string, path: string, record: { expiresAt: number } | null, secret: Buffer, secure: boolean, now: number) {
  let value = "";
  let maxAge = 0;
  if (record && record.expiresAt > now) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", secret, nonce).setAAD(Buffer.from(`${name}:v1`));
    const bytes = Buffer.concat([cipher.update(JSON.stringify(record), "utf8"), cipher.final()]);
    value = Buffer.concat([nonce, cipher.getAuthTag(), bytes]).toString("base64url");
    maxAge = Math.floor((record.expiresAt - now) / 1000);
  }
  return `${name}=${value}; Path=${path}; Max-Age=${maxAge}; HttpOnly${secure ? "; Secure" : ""}; SameSite=Lax`;
}

export function guestOrderCookie(record: GuestOrderSession | null, secret: Buffer, secure: boolean, now = Date.now()) {
  return sealGuestCookie(cookieName, cookiePath, record, secret, secure, now);
}

export function guestOrderLinkCookie(record: VerifiedLink | null, secret: Buffer, secure: boolean, now = Date.now()) {
  return sealGuestCookie(linkCookieName, guestOrderLinkPath, record, secret, secure, now);
}

function readGuestCookie<Record extends { expiresAt: number }>(
  header: string | null, secret: Buffer, name: string, shape: z.ZodType<Record>, now: number,
) {
  const prefix = `${name}=`;
  const cookies = header?.split(";").map((part) => part.trim()).filter((part) => part.startsWith(prefix));
  if (cookies?.length !== 1) return null;
  const encoded = cookies[0].slice(prefix.length);
  if (!/^[A-Za-z0-9_-]{1,1024}$/.test(encoded)) return null;
  const bytes = Buffer.from(encoded, "base64url");
  if (bytes.length <= 28 || bytes.toString("base64url") !== encoded) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", secret, bytes.subarray(0, 12))
      .setAAD(Buffer.from(`${name}:v1`)).setAuthTag(bytes.subarray(12, 28));
    const plaintext = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
    const record = shape.parse(JSON.parse(plaintext));
    return record.expiresAt > now ? record : null;
  } catch {
    return null;
  }
}

export function readGuestOrderSession(header: string | null, secret: Buffer, now = Date.now()) {
  return readGuestCookie(header, secret, cookieName, session, now);
}

export function readGuestOrderLinkCookie(header: string | null, secret: Buffer, now = Date.now()) {
  return readGuestCookie(header, secret, linkCookieName, verifiedLink, now);
}
