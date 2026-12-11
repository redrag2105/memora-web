import { cancellationRoute } from "../../../../../server/account/order-cancellation.ts";
import { guestOrdersRequest } from "../../../../../server/guest/orders-http.ts";

export function GET(request: Request) {
  const config = guestOrdersRequest(request);
  const session = config?.session;
  return cancellationRoute(request, config, {
    ...(session?.kind === "access" && session.identityId && {
      credentials: { "X-Guest-Access": session.credential }, expiresAt: session.expiresAt,
    }),
  });
}

export const POST = GET;
