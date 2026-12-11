import { createHmac, timingSafeEqual } from "node:crypto";
import {
  gatewayGuestOrderSyncPage, gatewayGuestOrderSyncReceipt, gatewayGuestOrderSyncStatus,
  guestOrderSyncInput, guestOrderSyncLimit, guestOrderSyncNotPending, guestOrderSyncUnavailable,
} from "../../../../../lib/guest-order-sync.ts";
import { getAccountConfig } from "../../../../../server/account/config.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";
import { GuestOrderUpstreamError, guestOrdersJson as respond, readGuestOrdersBody } from "../../../../../server/guest/orders-http.ts";
import { trustedGatewayHeaders } from "../../../../../server/trusted-client-ip.ts";

const signIn = "Sign in again to sync your guest orders.";

export async function GET(request: Request) { return handle(request, false); }
export async function POST(request: Request) { return handle(request, true); }

async function handle(request: Request, syncing: boolean) {
  const config = getAccountConfig();
  if (!config) return respond({ error: guestOrderSyncUnavailable }, 503);
  const url = new URL(request.url);
  if (syncing && (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin))) {
    return respond({ error: "This guest order sync request could not be verified." }, 403);
  }
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: signIn }, 401);

  const pageText = url.searchParams.get("page");
  if (url.searchParams.size && (url.searchParams.size !== 1 || !/^[1-9]\d{0,8}$/.test(pageText ?? ""))) {
    return respond({ error: "Choose a valid guest order page." }, 400);
  }
  const review = createHmac("sha256", config.secret).update(JSON.stringify(["guest-order-sync", session.accessToken])).digest();
  async function gateway(path: string, requestId?: string) {
    const response = await fetch(config!.baseUrl + path, {
      headers: { Accept: "application/json", Authorization: `Bearer ${session!.accessToken}`, ...await trustedGatewayHeaders(request.headers),
        ...(requestId && { "Content-Type": "application/json" }) },
      ...(requestId && { method: "POST", body: JSON.stringify({ requestId }) }),
      cache: "no-store", credentials: "omit", redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]),
    });
    if (response.status !== 200) {
      const conflict = response.status === 409 ? await response.json().catch(() => null) : null;
      if (response.status !== 409) void response.body?.cancel().catch(() => undefined);
      throw new GuestOrderUpstreamError(response.ok ? 502 : response.status, conflict?.message);
    }
    return response.json() as Promise<unknown>;
  }
  try {
    if (syncing) {
      const input = guestOrderSyncInput.safeParse(await readGuestOrdersBody(request, 768)).data;
      if (!input) return respond({ error: "Review your guest orders before syncing." }, 400);
      if (!timingSafeEqual(review, Buffer.from(input.review, "hex"))) {
        return respond({ error: "Your account session changed. Review the guest orders again before syncing." }, 409);
      }
      gatewayGuestOrderSyncReceipt.parse(await gateway("/identities/me/guest-orders/sync", input.requestId));
      return respond({ synced: true });
    }
    if (!pageText) {
      const { data } = gatewayGuestOrderSyncStatus.parse(await gateway("/identities/me"));
      return respond(data.guestOrderSync);
    }
    const page = Number(pageText);
    const { data, meta } = gatewayGuestOrderSyncPage.parse(await gateway(`/identities/me/guest-orders?page=${page}&limit=${guestOrderSyncLimit}`));
    if (meta.page !== page) throw new Error("Unexpected guest order page");
    return respond({ orders: data, page, total: meta.total, totalPages: meta.totalPages, review: review.toString("hex") });
  } catch (error) {
    if (error instanceof GuestOrderUpstreamError) {
      if (error.status === 401) return respond({ error: signIn }, 401);
      if (error.status === 409 && error.code === guestOrderSyncNotPending) {
        return respond({ error: "There are no guest orders waiting to sync with this account.", code: guestOrderSyncNotPending }, 409);
      }
      if (error.status === 429) return respond({ error: "Wait a moment before trying again." }, 429);
    }
    return respond({ error: syncing ? "We could not confirm the sync. Retry the same request or check your orders." : guestOrderSyncUnavailable }, 502);
  }
}
