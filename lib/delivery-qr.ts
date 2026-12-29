import { z } from "zod";

const id = z.uuid().transform((value) => value.toLowerCase());
const ttl = z.int().positive().max(900);
const timestamp = z.iso.datetime({ offset: true });
const qrToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const otp = z.string().regex(/^\d{6}$/);
const sessionStatus = z.enum(["CREATED", "VERIFIED", "EXPIRED", "COMPLETED", "CANCELLED"]);
const status = sessionStatus.or(z.enum(["NOT_STARTED", "RECOVERY_IN_PROGRESS"]));
const fulfillmentMode = z.enum(["DELIVERY", "PICKUP"]);
const body = { orderId: id, fulfillmentMode: fulfillmentMode.default("DELIVERY") };
const challengeBody = { challengeId: id, maskedEmail: z.string().min(3).max(254) };
const proof = z.string().regex(/^\d{13}\.[a-f0-9]{64}$/);

export const deliveryQrInput = z.discriminatedUnion("action", [
  z.strictObject({ ...body, action: z.literal("view") }),
  z.strictObject({ ...body, action: z.literal("challenge"), sessionId: id }),
  z.strictObject({ ...body, action: z.literal("replace"), sessionId: id, challengeId: id, proof, requestId: id, otp }),
]);
export const deliveryQrView = z.discriminatedUnion("state", [
  z.object({ state: z.literal("ready"), sessionId: id, expiresAt: timestamp, qrToken: z.union([qrToken, z.string().regex(/^\d{6}$/)]), canReplace: z.boolean() }),
  z.object({ state: z.literal("waiting"), sessionId: id.optional(), reason: z.enum([
    "ORDER_NOT_READY", "NO_CURRENT_DELIVERY_DATE", "AWAITING_PUBLISHED_TRIP", "RECOVERY_IN_PROGRESS", "EXPIRED", "SESSION_UNAVAILABLE",
  ]).optional() }),
  z.object({ state: z.enum(["verified", "completed"]), sessionId: id.optional() }),
]);
export const deliveryQrChallenge = z.object({ ...challengeBody, expiresAt: z.int().positive(), proof });
export const replacedDeliveryQr = z.object({ state: z.literal("replaced") });

export const orderForDeliveryQr = z.object({ statusCode: z.literal(200), data: z.object({
  id, status: z.string(), fulfillmentMode,
  items: z.array(z.object({ personalizationPackage: z.string() })).optional(),
}) });
export const deliveryProgress = z.object({ statusCode: z.literal(200), data: z.object({
  orderStatus: z.string(), status, handoverStatus: status, sessionId: id.optional(),
  deliveryAppointment: z.object({ appointmentId: id, date: z.iso.date(), status: z.string() }).optional(),
}) });
export const deliverySession = z.object({ statusCode: z.literal(200), data: z.object({
  sessionId: id, status: sessionStatus, expiresAt: timestamp, verificationExpiresAt: timestamp.optional(),
  claimId: z.never().optional(), qrToken: qrToken.optional(), deliveryCode: z.string().regex(/^\d{6}$/).optional(),
}) });
export const deliveryChallengeReceipt = z.object({ statusCode: z.literal(202), data: z.object({
  ...challengeBody, expiresInSeconds: ttl, retryAfterSeconds: ttl,
}) });
export const deliveryReplacementReceipt = z.object({ statusCode: z.literal(200), data: z.object({
  sessionId: id, expiresAt: timestamp,
}) });
