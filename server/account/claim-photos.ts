import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { claimPhotoMaxBytes, claimPhotoTypes, claimUploadTicket } from "../../lib/account-claim-photos.ts";
import { readRasterImage } from "./raster-image.ts";

type ContentType = z.infer<typeof claimPhotoTypes>;
const offer = z.object({ statusCode: z.literal(201), data: z.object({
  uploadId: z.uuidv4(), uploadUrl: z.string().max(2048), uploadHeaders: z.record(z.string(), z.string()),
  expiresAt: z.iso.datetime({ offset: true }),
}) });
const storageOrigin = "https://storage.memora.style";
const storageBucket = "memora-personalization";

export function readClaimPhoto(request: Request) {
  return readRasterImage(request, claimPhotoMaxBytes);
}

export async function putClaimPhoto(request: Request, payload: unknown, expected: { claimId: string; uploadId: string },
  photo: { bytes: Uint8Array; contentType: ContentType }) {
  const { data } = offer.parse(payload);
  const url = new URL(data.uploadUrl);
  const path = `/${storageBucket}/after-sales/claims/${expected.claimId}/evidence/${expected.uploadId}`;
  const expiry = Date.parse(data.expiresAt) - Date.now();
  const headers = new Headers(data.uploadHeaders);
  if (data.uploadId !== expected.uploadId || url.origin !== storageOrigin || url.pathname !== path ||
      url.username || url.password || url.hash || !url.searchParams.get("X-Amz-Signature") ||
      expiry <= 0 || expiry > 315_000 || Array.from(headers).length !== 1 || headers.get("Content-Type") !== photo.contentType) {
    throw new Error("Unexpected claim upload location");
  }
  const response = await fetch(url.href, { method: "PUT", body: photo.bytes as Uint8Array<ArrayBuffer>, headers,
    redirect: "error", credentials: "omit", cache: "no-store",
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(Math.min(expiry, 20_000))]) });
  void response.body?.cancel().catch(() => undefined);
  if (!response.ok) throw new Error("Claim photo upload failed");
}

function signature(secret: Buffer, scope: string, uploadId: string, expiresAt: string) {
  return createHmac("sha256", secret).update(JSON.stringify(["claim-photo-v1", scope, uploadId, expiresAt])).digest();
}

export function issueClaimPhotoTicket(secret: Buffer, scope: string, uploadId: string) {
  const expiresAt = String(Date.now() + 60 * 60_000);
  return `${uploadId}.${expiresAt}.${signature(secret, scope, uploadId, expiresAt).toString("hex")}`;
}

export function readClaimPhotoTicket(secret: Buffer, scope: string, ticket: string) {
  if (!claimUploadTicket.safeParse(ticket).success) return;
  const [uploadId, expiresAt, proof] = ticket.split(".");
  if (!z.uuidv4().safeParse(uploadId).success || Number(expiresAt) <= Date.now() ||
      !timingSafeEqual(Buffer.from(proof, "hex"), signature(secret, scope, uploadId, expiresAt))) return;
  return uploadId;
}
