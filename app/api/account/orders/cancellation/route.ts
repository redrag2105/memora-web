import { getAccountConfig } from "../../../../../server/account/config.ts";
import { cancellationRoute } from "../../../../../server/account/order-cancellation.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";

export function GET(request: Request) {
  const config = getAccountConfig();
  const session = config && readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  return cancellationRoute(request, config, {
    enabled: process.env.MEMORA_ORDER_CANCELLATION_REQUEST === "true",
    ...(session && { credentials: { Authorization: `Bearer ${session.accessToken}` }, expiresAt: session.accessExpiresAt }),
  });
}

export const POST = GET;
