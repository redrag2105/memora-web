import { z } from "zod";
import { customerIdentityRequired } from "../../lib/account-orders.ts";
import { collectionFailure } from "../../lib/customer-collection.ts";
import { guestOrderSyncRequired, guestOrderSyncStatus } from "../../lib/guest-order-sync.ts";

const actorIdentityRequired = "Actor customer identity id is required";
const gatewayError = z.object({ code: z.string().optional(), message: z.string().optional() });
const identityResponse = z.object({
  statusCode: z.literal(200),
  data: z.object({
    primary: z.object({ id: z.uuid() }).nullable(),
    guestOrderSync: guestOrderSyncStatus,
  }),
});

export function readCollectionGatewayReason(status: number, body: unknown) {
  const error = gatewayError.safeParse(body).data;
  if (status === 409 && (error?.message === guestOrderSyncRequired || error?.code === guestOrderSyncRequired)) return guestOrderSyncRequired;
  if (status === 400 && error?.message === actorIdentityRequired) return actorIdentityRequired;
}

export async function collectionAccessFailure(
  status: number,
  reason: string | undefined,
  readIdentity: () => Promise<unknown>,
) {
  if (status === 401) return { status, code: "UNAUTHORIZED" };
  if (status === 403 || status === 404) return { status, code: status === 403 ? "FORBIDDEN" : "NOT_FOUND" };
  if (status === 409 && reason === guestOrderSyncRequired) return { status, code: guestOrderSyncRequired };
  if (status === 400 && reason === actorIdentityRequired) {
    const identity = identityResponse.safeParse(await readIdentity());
    if (identity.success && identity.data.data.primary === null) {
      return identity.data.data.guestOrderSync.status === "PENDING"
        ? { status: 409, code: guestOrderSyncRequired }
        : { status: 403, code: customerIdentityRequired };
    }
  }
  return { status: 502, code: collectionFailure.upstream };
}
