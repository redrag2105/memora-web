import { cancellationRoute } from "../../../../../server/account/order-cancellation.ts";
import { guestOrdersRequest } from "../../../../../server/guest/orders-http.ts";

export function GET(request: Request) {
  const config = guestOrdersRequest(request);
  const session = config?.session;
  return cancellationRoute(request, config, {
    enabled: process.env.MEMORA_ORDER_CANCELLATION_REQUEST === "true",
    ...(session?.kind === "access" && session.identityId && {
      credentials: { "X-Guest-Access": session.credential }, expiresAt: session.expiresAt,
    }),
  });
}

export const POST = GET;
