import { z } from "zod";
import { accountFlowHref } from "./account-destination.ts";

export const guestOrderSyncRequired = "GUEST_ORDER_SYNC_REQUIRED";
export const guestOrderSyncRequiredMessage = "Sync the guest orders from your email with your account to continue.";
export const guestOrderSyncNotPending = "GUEST_ORDER_SYNC_NOT_PENDING";
export const guestOrderSyncUnavailable = "Guest order sync is temporarily unavailable. Try again.";
export const guestOrderSyncPath = "/profile/guest-orders";
export const guestOrderSyncApi = "/api/account/guest-orders/sync";
export const guestOrderSyncLimit = 10;

export function guestOrderSyncHref(returnTo?: string) {
  return accountFlowHref(guestOrderSyncPath, returnTo?.startsWith(guestOrderSyncPath) ? undefined : returnTo);
}

const count = z.int().nonnegative();
const review = z.string().regex(/^[a-f0-9]{64}$/);
export const guestOrderSyncStatus = z.discriminatedUnion("status", [
  z.object({ status: z.literal("NONE") }), z.object({ status: z.literal("PENDING"), orderCount: count.optional() }),
]);
const order = z.object({
  id: z.uuid(), orderNo: z.string().min(1).max(100), status: z.string().min(1).max(50),
  totalAmount: z.number().nonnegative(), currency: z.string().regex(/^[A-Z]{3}$/), ringCount: count,
  createdAt: z.iso.datetime({ offset: true }),
});
const pagination = z.object({ page: z.int().positive(), limit: z.literal(guestOrderSyncLimit), total: count, totalPages: count });
export const gatewayGuestOrderSyncStatus = z.object({ statusCode: z.literal(200), data: z.object({
  guestOrderSync: guestOrderSyncStatus.default({ status: "NONE" }),
}) });
export const gatewayGuestOrderSyncPage = z.object({ statusCode: z.literal(200), data: z.array(order).max(guestOrderSyncLimit), meta: pagination });
export const gatewayGuestOrderSyncReceipt = z.object({ statusCode: z.literal(200), data: z.object({
  customerIdentityId: z.uuid(), userId: z.uuid(), isPrimaryForUser: z.literal(true), accountLinkedAt: z.iso.datetime({ offset: true }),
}) });
export const guestOrderSyncPage = z.object({
  orders: z.array(order).max(guestOrderSyncLimit), page: pagination.shape.page,
  total: count, totalPages: count, review,
});
export const guestOrderSyncInput = z.strictObject({ requestId: z.uuid(), review });
export const guestOrderSyncResult = z.object({ synced: z.literal(true) });

export type GuestOrderSyncPage = z.infer<typeof guestOrderSyncPage>;
