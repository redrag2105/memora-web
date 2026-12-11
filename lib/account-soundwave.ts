import { z } from "zod";
import { storefrontTemplateCodeSchema } from "./catalog/public-catalog.ts";

export const maxSoundwaveBytes = 10 * 1024 * 1024;
export const soundwaveUploadOrderStatus = "DESIGN_IN_PROGRESS";
export const soundwaveContentType = z.enum(["audio/wav", "audio/mpeg", "audio/mp4", "audio/aac"]);
export const soundwaveAccept = "audio/wav,audio/mpeg,audio/mp4,audio/aac,audio/ogg,.wav,.mp3,.m4a,.aac,.ogg,.opus";
export const soundwaveDuration = z.number().int().min(3000).max(30_000);
export const soundwaveUploadOrigin = z.enum(["UPLOAD", "IN_APP_RECORDING"]);
export const soundwaveOfferSchema = z.object({
  url: z.url(), headers: z.record(z.string(), z.string()), expiresAt: z.number().int(), ticket: z.string().min(1),
});
export const soundwaveAcceptedStatus = z.enum(["ACCEPTED", "PROCESSING", "READY"]);
export const soundwaveUploadReceipt = z.object({ status: soundwaveAcceptedStatus });
export const soundwaveUploadScopeSchema = z.object({
  rings: z.array(z.object({ id: z.uuid(), itemNo: z.int().min(1).max(2) })).min(1).max(2),
});
export type SoundwaveUploadScope = z.output<typeof soundwaveUploadScopeSchema>;

export const soundwaveStudioRing = z.object({
  itemNo: z.int().min(1).max(2), versionId: z.uuid(), templateId: z.uuid(),
  templateCode: storefrontTemplateCodeSchema, variantId: z.uuid(),
  name: z.string().min(1).max(500), material: z.string().min(1).max(500),
  gemstones: z.array(z.object({ slotNumber: z.int().nonnegative(), optionId: z.uuid(),
    name: z.string().min(1).max(500), certified: z.boolean() })).max(50),
});
export const soundwaveUploadErrorCode = z.enum(["UPLOAD_FILE_MISSING", "UPLOAD_INVALID", "SOURCE_LOCKED_BY_RING"]);
export type SoundwaveUploadErrorCode = z.infer<typeof soundwaveUploadErrorCode>;

export function hasPaidSoundwaveDeposit(payments: ReadonlyArray<{
  transactionType: string; paymentStage: string; status: string; amount: number; currency: string;
}>) {
  return payments.some(({ transactionType, paymentStage, status, amount, currency }) =>
    transactionType === "PAYMENT" && ["P1", "DEPOSIT_P1"].includes(paymentStage) &&
    status === "SUCCEEDED" && amount > 0 && currency === "VND",
  ) && !payments.some(({ transactionType }) => /refund|chargeback/i.test(transactionType));
}

export function getSoundwaveContentType(file: File) {
  const browserMime = file.type.split(";", 1)[0].trim().toLowerCase();
  const mime = browserMime === "audio/x-wav" || browserMime === "audio/wave" ? "audio/wav"
    : browserMime === "audio/x-m4a" ? "audio/mp4"
      : browserMime === "audio/mp3" || browserMime === "audio/x-mp3" || browserMime === "audio/mpeg3" ? "audio/mpeg" : browserMime;
  const contentType = soundwaveContentType.safeParse(mime);
  if (contentType.success) return contentType.data;
  if (mime && mime !== "application/octet-stream") return null;
  switch (file.name.split(".").at(-1)?.toLowerCase()) {
    case "wav": return "audio/wav";
    case "mp3": return "audio/mpeg";
    case "m4a": return "audio/mp4";
    case "aac": return "audio/aac";
    default: return null;
  }
}
