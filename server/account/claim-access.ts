import { guestOrdersRequest } from "../guest/orders-http.ts";
import type { ClaimAudience } from "../../lib/account-claims.ts";
import { getAccountConfig } from "./config.ts";
import { readAccountSessionCookie } from "./session.ts";

export type { ClaimAudience } from "../../lib/account-claims.ts";

export function resolveClaimAccess(request: Request, audience: ClaimAudience) {
  if (audience === "guest") {
    const config = guestOrdersRequest(request);
    const session = config?.session;
    const access = session?.kind === "access" && session.identityId
      ? { headers: { "X-Guest-Access": session.credential }, expiresAt: session.expiresAt } : null;
    return { config, access };
  }
  const config = getAccountConfig();
  const session = config && readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  const access = session && session.accessExpiresAt > Date.now()
    ? { headers: { Authorization: `Bearer ${session.accessToken}` }, expiresAt: session.accessExpiresAt } : null;
  return { config, access };
}
