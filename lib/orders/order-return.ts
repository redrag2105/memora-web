import { z } from "zod";
import { claimPageNumber, claimStatus } from "../account-claims.ts";
import { readOrderStatusSelection } from "../account-orders.ts";
import { galleryHref, readGalleryQuery } from "./order-gallery-query.ts";

const origin = "https://memora.invalid";
const guestClaimsPath = "/account/claims";
const claimsSelection = z.strictObject({
  view: z.literal("guest"),
  claim: z.uuid().transform((value) => value.toLowerCase()).optional(),
  page: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(claimPageNumber).optional(),
  status: claimStatus.optional(),
});

function localQuery(value: string | undefined, path: string) {
  if (!value?.startsWith(`${path}?`) || value.length > 1024) return undefined;
  const url = new URL(value, origin);
  if (url.origin !== origin || url.pathname !== path || url.hash || new Set(url.searchParams.keys()).size !== url.searchParams.size) return undefined;
  return url.searchParams;
}

export function guestClaimsHref(selection: { claimId?: string; page: number; status?: z.infer<typeof claimStatus> }) {
  return `${guestClaimsPath}?${new URLSearchParams({ view: "guest", page: String(selection.page),
    ...(selection.claimId && { claim: selection.claimId }), ...(selection.status && { status: selection.status }),
  })}`;
}

export function guestClaimsReturn(value: string | undefined) {
  const query = localQuery(value, guestClaimsPath);
  if (!query) return undefined;
  const result = claimsSelection.safeParse(Object.fromEntries(query));
  if (result.success) return guestClaimsHref({ claimId: result.data.claim, page: result.data.page ?? 1, status: result.data.status });
}

export function ringFolioReturn(value: string | undefined, orderId: string, ringId: string) {
  const query = localQuery(value, "/orders") ?? localQuery(value, "/order-status");
  const parsed = query && readOrderStatusSelection(Object.fromEntries(query));
  const matching = parsed?.orderId === orderId.toLowerCase() && parsed.ringId === ringId.toLowerCase() &&
    !query?.has("view") && !parsed.claim && !parsed.paymentId && !parsed.transactionId && !query?.has("task");
  const clean = matching && query ? readGalleryQuery(query) : readGalleryQuery(new URLSearchParams());
  return `${galleryHref(clean, false, orderId)}&ring=${encodeURIComponent(ringId)}`;
}

export function personalizationReturn(value: string | undefined, orderId: string, ringId: string) {
  const query = localQuery(value, "/orders") ?? localQuery(value, "/order-status");
  const parsed = query && readOrderStatusSelection(Object.fromEntries(query));
  if (parsed?.orderId !== orderId || parsed.ringId || query?.has("view") || query?.has("task") || parsed.claim || parsed.paymentId || parsed.transactionId) {
    return ringFolioReturn(value, orderId, ringId);
  }
  return galleryHref(readGalleryQuery(query ?? new URLSearchParams()), false, orderId);
}

export function studioEngravingReviewHref(orderId: string, ringId: string, versionId: string, kind: "SOUNDWAVE" | "FINGERPRINT", returnTo?: string) {
  return `/orders/${orderId}/personalize?${new URLSearchParams({ ring: ringId, version: versionId, step: "review",
    ...(kind === "SOUNDWAVE" && { editor: "soundwave" }), ...(returnTo && { return: returnTo }),
  })}`;
}
