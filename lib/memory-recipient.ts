import { z } from "zod";
import { memoryNotesSchema } from "./memory-notes.ts";
import { memoryMediaViewToken, memoryPhotoGallery } from "./memory-photo.ts";
import { memoryMediaItemsSchema } from "./memory-media.ts";
import { memoryPin, memoryPinOtp } from "./memory-pin-reset.ts";
import { memorySignatureView, memoryTemplate } from "./memory-templates.ts";
import { memoryPoster } from "./memory-kit.ts";

export const memoryInvitationToken = z.string().regex(/^[a-f0-9]{64}$/);
export const memoryArScan = z.object({ expiresAt: z.int().positive(), view: z.string().min(40).max(2048) });
export const memoryArScanWithModel = memoryArScan.extend({
  model: z.discriminatedUnion("state", [
    z.object({ state: z.literal("enabled"), ringId: z.uuid() }),
    z.object({ state: z.literal("pin-required") }),
  ]).optional(),
});
export type MemoryArScan = z.infer<typeof memoryArScanWithModel>;
export const memoryArReadiness = z.enum(["ready", "missing", "pending", "quality", "invalid", "expired"]);
export const memoryRecipientView = z.discriminatedUnion("state", [
  z.object({ state: z.enum(["unavailable", "invitation", "verified", "locked"]) }),
  z.object({ state: z.literal("code"), maskedEmail: z.string().min(1).max(254), expiresAt: z.int().positive(), retryAt: z.int().positive() }),
  z.object({
    state: z.literal("ready"), notes: memoryNotesSchema.shape.notes, expiresAt: z.int().positive(),
    photos: memoryPhotoGallery.optional(),
    media: memoryMediaItemsSchema.optional(),
    template: memoryTemplate.optional(),
    poster: memoryPoster.optional(),
    posterTextIds: z.array(z.uuid()).max(200).optional(),
    signature: memorySignatureView.extend({ view: memoryMediaViewToken }).optional(),
    arScan: memoryArScanWithModel.optional(),
  }),
]);
export const memoryRecipientCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("challenge") }),
  z.strictObject({ action: z.literal("dismiss-invitation") }),
  z.strictObject({ action: z.literal("redeem"), otp: memoryPinOtp }),
  z.strictObject({ action: z.literal("unlock"), pin: memoryPin }),
]);
