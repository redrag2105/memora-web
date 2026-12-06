import { z } from "zod";

const id = z.uuid().transform((value) => value.toLowerCase());
export const newClaimTypes = z.enum(["WARRANTY", "MAINTENANCE", "RETURN"]);
export const newClaimInput = z.strictObject({
  requestId: z.uuidv4().transform((value) => value.toLowerCase()), orderId: id, ringItemId: id, versionId: id,
  claimType: newClaimTypes, issueCategory: z.string().trim().min(1).max(80), description: z.string().trim().min(1).max(2000),
  requestedResolution: z.string().trim().min(1).max(80).optional(),
});
export const newClaimReceipt = z.object({
  claimId: id, claimNo: z.string().min(1).max(120), status: z.enum(["SUBMITTED", "DECISION_PENDING"]),
  submittedAt: z.iso.datetime({ offset: true }),
});
export const newClaimReceiptEnvelope = z.object({ statusCode: z.literal(201), data: newClaimReceipt });

export function canStartOrderClaim({ status, fulfillmentMode }: { status: string; fulfillmentMode?: string | null }) {
  return status === "COMPLETED" && (fulfillmentMode === "PICKUP" || fulfillmentMode === "DELIVERY");
}

export function matchesNewClaim(receipt: z.infer<typeof newClaimReceipt>, requestId: string) {
  return receipt.claimId === requestId && receipt.claimNo === `CLM-${requestId.toUpperCase()}`;
}
