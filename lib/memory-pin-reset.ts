import { z } from "zod";

export const memoryPin = z.string().regex(/^[0-9]{4,6}$/);
export const memoryPinOtp = z.string().regex(/^[0-9]{6}$/);
export const memoryPinResetChallengeInput = z.strictObject({ action: z.literal("reset-challenge"), cardId: z.uuid() });
export const memoryPinResetInput = z.strictObject({
  action: z.literal("reset"), cardId: z.uuid(), challengeId: z.uuid(), otp: memoryPinOtp, newPin: memoryPin,
});

export const memoryPinResetChallenge = z.object({
  challengeId: z.uuid(), expiresInSeconds: z.int().positive().max(3600),
  retryAfterSeconds: z.int().nonnegative().max(86400),
  maskedEmail: z.string().max(254).regex(/^[^\s@]\*\*\*@[^\s@]+$/u),
});
export const memoryPinResetResult = z.object({ success: z.literal(true) });
export const memoryPinResetChallengeReceipt = z.object({ statusCode: z.literal(202), data: memoryPinResetChallenge });
export const memoryPinResetReceipt = z.object({
  statusCode: z.literal(200), data: memoryPinResetResult.extend({ updatedAt: z.iso.datetime({ offset: true }) }),
});
export type MemoryPinResetAction = z.infer<typeof memoryPinResetChallengeInput> | z.infer<typeof memoryPinResetInput>;
