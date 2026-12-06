import { z } from "zod";

export const claimPhotoTypes = z.enum(["image/jpeg", "image/png", "image/webp"]);
export const claimPhotoLimit = 5;
export const claimPhotoMaxBytes = 10 * 1024 * 1024;
export const claimUploadTicket = z.string().regex(/^[a-f0-9-]{36}\.\d{13}\.[a-f0-9]{64}$/);
export const claimPhotoStaged = z.object({ ticket: claimUploadTicket });
