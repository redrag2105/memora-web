import { preProductionCancellation } from "../../../../../server/account/pre-production-cancellation.ts";
import { guestOrdersRequest } from "../../../../../server/guest/orders-http.ts";

export function GET(request: Request) {
  const config = guestOrdersRequest(request);
  const session = config?.session;
  return preProductionCancellation(request, config, "guest", session?.kind === "access" && session.identityId ? {
    headers: { "X-Guest-Access": session.credential }, expiresAt: session.expiresAt, identityId: session.identityId,
  } : undefined);
}

export const POST = GET;
