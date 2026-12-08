import { z } from "zod";

const id = z.uuid();
const date = z.iso.datetime({ offset: true });
export const memoryGrantEmail = z.string().trim().max(320).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/u);
const grantStatus = z.enum(["PENDING", "ACTIVE", "REVOKED", "EXPIRED"]);
const customerGrant = z.object({
  id,
  maskedEmail: z.string().min(1).max(330),
  status: grantStatus,
  createdAt: date,
  inviteExpiresAt: date.optional(),
  acceptedAt: date.optional(),
  lastAccessedAt: date.optional(),
});
export const memoryGrantsSchema = z.object({ cardId: id, grants: z.array(customerGrant) });
export type AccountMemoryGrants = z.infer<typeof memoryGrantsSchema>;
export const memoryGrantReviewSchema = z.object({
  cardId: id, grantId: id, recipientEmail: memoryGrantEmail,
});
export type MemoryGrantReview = z.infer<typeof memoryGrantReviewSchema>;
export const memoryGrantRevocation = z.strictObject({
  cardId: id, grantId: id, recipientEmail: memoryGrantEmail, confirmed: z.literal(true),
});
export const memoryGrantInvitation = z.strictObject({ cardId: id, recipientEmail: memoryGrantEmail.max(254), confirmed: z.literal(true) });
export const memoryGrantInvitationResult = memoryGrantsSchema.extend({ invitationId: id });
const upstreamGrant = customerGrant.omit({ maskedEmail: true }).extend({
  memoryCardId: id,
  granteeEmail: memoryGrantEmail,
});
const upstreamList = z.object({
  statusCode: z.literal(200),
  data: z.object({ items: z.array(upstreamGrant).default([]) }),
});
export const memoryGrantRevokedResponse = z.object({ statusCode: z.literal(200), data: z.object({ success: z.literal(true) }) });
export const memoryGrantInvitationReceipt = z.object({ statusCode: z.literal(201), data: z.object({
  grantId: id, memoryCardId: id, granteeEmail: memoryGrantEmail, expiresAt: date,
}) });

export function readMemoryGrants(payload: unknown, cardId: string) {
  const { data: { items } } = upstreamList.parse(payload);
  if (items.some((item) => item.memoryCardId !== cardId) || new Set(items.map((item) => item.id)).size !== items.length) {
    throw new Error("Invalid Memory access list");
  }
  return items;
}

export function discloseMemoryGrants(cardId: string, items: ReturnType<typeof readMemoryGrants>): AccountMemoryGrants {
  return { cardId, grants: items.map((item) => {
    const [local, domain] = item.granteeEmail.split("@");
    return customerGrant.parse({ ...item, maskedEmail: `${Array.from(local)[0]}•••@${domain}` });
  }) };
}

export function canRevokeMemoryGrant(status: z.infer<typeof grantStatus>) {
  return status === "PENDING" || status === "ACTIVE";
}
