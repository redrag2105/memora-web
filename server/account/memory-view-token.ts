import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { memoryMediaViewToken } from "../../lib/memory-photo.ts";
import { z } from "zod";

export const memoryPosterViewScope = "memora-memory-poster:v1";
export const memoryPosterProof = z.object({
  cardId: z.uuid(), sessionHash: z.string(), expiresAt: z.int(), unlockToken: z.string().regex(/^[0-9a-f]{64}$/).optional(),
});

export function sealMemoryView(record: object, secret: Buffer, scope: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, nonce).setAAD(Buffer.from(scope));
  return Buffer.concat([nonce, cipher.update(JSON.stringify(record)), cipher.final(), cipher.getAuthTag()]).toString("base64url");
}

export function openMemoryView(value: string | null, secret: Buffer, scope: string): unknown {
  if (!value || !memoryMediaViewToken.safeParse(value).success) return;
  const bytes = Buffer.from(value, "base64url");
  if (bytes.toString("base64url") !== value) return;
  try {
    const decipher = createDecipheriv("aes-256-gcm", secret, bytes.subarray(0, 12))
      .setAAD(Buffer.from(scope)).setAuthTag(bytes.subarray(-16));
    const plaintext = Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]);
    return JSON.parse(plaintext.toString("utf8"));
  } catch {
    return;
  }
}
