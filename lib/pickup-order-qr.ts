import { z } from "zod";

const orderId = z.uuid().transform((value) => value.toLowerCase());
const qr = { qrToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/), expiresAt: z.iso.datetime({ offset: true }) };

export const pickupOrderQrInput = z.strictObject({ orderId });
export const pickupOrderQrView = z.object({ orderId, ...qr });
export const pickupOrderQrReceipt = z.object({ statusCode: z.literal(200), data: z.object({
  sessionId: z.uuid(), status: z.literal("CREATED"), claimId: z.never().optional(), ...qr,
}) });

export function pickupStoreDay(now = Date.now()) {
  return new Date(now + 7 * 60 * 60 * 1_000).toISOString().slice(0, 10);
}
