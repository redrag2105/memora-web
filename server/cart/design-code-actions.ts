import { fetchFromGateway } from "../trusted-client-ip.ts";
import { readActiveCart } from "../../lib/catalog/account-cart.ts";
import { issueDesignCodeInput, readDesignCodeIssue, readDesignCodeRevoke, revokeDesignCodeInput, type DraftSharePurpose } from "../../lib/design-code-actions.ts";
import { getAccountConfig } from "../account/config.ts";
import { readAccountSessionCookie } from "../account/session.ts";
import { isGuestCartEnabled } from "../guest/config.ts";
import { readGuestOrdersBody } from "../guest/orders-http.ts";
import { readGuestSession } from "../guest/session.ts";

function respond(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function manageDesignCode(request: Request, scope: "guest" | "account", action: "issue" | "revoke",
  purpose: DraftSharePurpose = "DESIGN_CODE") {
  const kind = purpose === "PREVIEW_LINK" ? "preview link" : "Design Code";
  const uncertain = action === "issue"
    ? `We could not confirm that a ${kind} was created.`
    : `We could not confirm that this ${kind} was revoked.`;
  const config = getAccountConfig();
  if (!config || (scope === "guest" && !isGuestCartEnabled())) return respond({ error: "Sharing is unavailable." }, 404);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const credentials = new Headers({ Accept: "application/json" });
  const cookie = request.headers.get("Cookie");
  const expired = "Refresh your cart to restore your session.";
  if (scope === "guest") {
    const session = readGuestSession(cookie, config.secret);
    if (!session) return respond({ error: expired }, 401);
    credentials.set("X-Guest-Session", session.token);
  } else {
    const session = readAccountSessionCookie(cookie, config.secret);
    if (!session || session.accessExpiresAt <= Date.now()) return respond({ error: expired }, 401);
    credentials.set("Authorization", `Bearer ${session.accessToken}`);
  }
  const body = await readGuestOrdersBody(request, 512);
  const input = (action === "issue" ? issueDesignCodeInput : revokeDesignCodeInput).safeParse(body);
  if (!input.success) return respond({ error: `The selected ring or ${kind} is invalid.` }, 400);

  const options = { headers: credentials, cache: "no-store", credentials: "omit", redirect: "error" } as const;
  const draftUnavailable = "This ring is no longer in your active cart.";
  try {
    const current = await fetchFromGateway(`${config.baseUrl}/cart`, {
      ...options, method: "GET", signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
    });
    if (current.status !== 200) {
      void current.body?.cancel().catch(() => undefined);
      if (current.status === 401) return respond({ error: expired }, 401);
      if ([403, 404, 409].includes(current.status)) return respond({ error: draftUnavailable }, 409);
      if (current.status === 429) return respond({ error: "Wait a moment before trying again." }, 429);
      return respond({ error: "Your active cart could not be verified." }, 502);
    }
    const cart = readActiveCart(await current.json());
    if (!cart.items.some(({ draftId }) => draftId === input.data.draftId)) return respond({ error: draftUnavailable }, 409);
  } catch {
    return respond({ error: "Your active cart could not be verified." }, 502);
  }

  const path = `${config.baseUrl}/design/drafts/${input.data.draftId}/share-links`;
  const revoke = "linkId" in input.data ? input.data.linkId : undefined;
  if (!revoke) credentials.set("Content-Type", "application/json");
  try {
    const result = await fetchFromGateway(revoke ? `${path}/${revoke}?purpose=${purpose}` : path, {
      ...options, method: revoke ? "DELETE" : "POST", body: revoke ? undefined : JSON.stringify({ purpose }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]),
    });
    if (result.status !== (revoke ? 200 : 201)) {
      void result.body?.cancel().catch(() => undefined);
      if (result.status === 401) return respond({ error: expired }, 401);
      if ([400, 403, 404, 409, 422].includes(result.status)) {
        return respond({ error: revoke ? `This ${kind} could not be found for the selected ring.` :
          purpose === "PREVIEW_LINK" ? "A preview could not be shared for this ring." : draftUnavailable }, 409);
      }
      if (result.status === 429) return respond({ error: "Wait a moment before trying again." }, 429);
      return respond({ error: uncertain }, 502);
    }
    const receipt: unknown = await result.json();
    return revoke ? respond(readDesignCodeRevoke(receipt)) : respond(readDesignCodeIssue(receipt, purpose), 201);
  } catch {
    return respond({ error: uncertain }, 502);
  }
}
