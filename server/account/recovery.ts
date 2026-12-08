import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const cookieName = "memora_password_recovery";
const recoveryPath = "/api/account/reset-password";
const cookieTtlSeconds = 15 * 60;
const recoveryContext = Buffer.from(cookieName);

export const recoveryIdPattern = /^[A-Za-z0-9_-]{16}$/;
export const recoveryCredentialPattern = /^[A-Za-z0-9_-]{43}$/;

export function recoveryCookie(value: string, secure: boolean) {
  const maxAge = value ? cookieTtlSeconds : 0;
  return `${cookieName}=${value}; Path=${recoveryPath}; Max-Age=${maxAge}; HttpOnly${secure ? "; Secure" : ""}; SameSite=Lax`;
}

export function sealRecoveryCredential(credential: string, secret: Buffer) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, nonce).setAAD(recoveryContext);
  const expiresAt = Date.now() + cookieTtlSeconds * 1000;
  const payload = Buffer.concat([cipher.update(`${expiresAt}.${credential}`, "utf8"), cipher.final()]);
  return { id: nonce.toString("base64url"), value: Buffer.concat([nonce, cipher.getAuthTag(), payload]).toString("base64url") };
}

export function readRecoveryCredential(header: string | null, id: string, secret: Buffer) {
  const prefix = `${cookieName}=`;
  const matching = header?.split(";").map((cookie) => cookie.trim()).filter((cookie) => cookie.startsWith(prefix));
  if (matching?.length !== 1) return null;
  const encoded = matching[0].slice(prefix.length);
  if (!/^[A-Za-z0-9_-]{1,180}$/.test(encoded)) return null;
  const packet = Buffer.from(encoded, "base64url");
  const nonce = packet.subarray(0, 12);
  if (packet.length < 29 || packet.toString("base64url") !== encoded || nonce.toString("base64url") !== id) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", secret, nonce).setAAD(recoveryContext).setAuthTag(packet.subarray(12, 28));
    const plaintext = Buffer.concat([decipher.update(packet.subarray(28)), decipher.final()]).toString("utf8");
    const [expiry, credential] = plaintext.split(".");
    return Number(expiry) > Date.now() && recoveryCredentialPattern.test(credential) ? credential : null;
  } catch {
    return null;
  }
}
