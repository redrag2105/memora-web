import { getAccountConfig } from "../../../../../server/account/config.ts";
import { preProductionCancellation } from "../../../../../server/account/pre-production-cancellation.ts";
import { readAccountSessionCookie } from "../../../../../server/account/session.ts";

export function GET(request: Request) {
  const config = getAccountConfig();
  const session = config && readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  return preProductionCancellation(request, config, "account", session ? {
    headers: { Authorization: `Bearer ${session.accessToken}` }, expiresAt: session.accessExpiresAt,
  } : undefined);
}

export const POST = GET;
