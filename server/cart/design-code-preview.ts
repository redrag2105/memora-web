import { designCodeInput, readDesignCodePreview } from "../../lib/design-code-preview.ts";
import { getAccountConfig } from "../account/config.ts";
import { readAccountSessionCookie } from "../account/session.ts";
import { isGuestCartEnabled } from "../guest/config.ts";
import { readGuestOrdersBody } from "../guest/orders-http.ts";
import { readGuestSession } from "../guest/session.ts";

const unavailable = "The design preview is temporarily unavailable.";
const missingCode = "This Design Code is invalid, expired or already used.";

function respond(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function previewDesignCode(request: Request, scope: "guest" | "account") {
  const config = getAccountConfig();
  if (!config || (scope === "guest" && !isGuestCartEnabled())) return respond({ error: unavailable }, 404);
  const url = new URL(request.url);
  if (url.search || request.headers.get("Origin") !== (config.origin ?? url.origin)) {
    return respond({ error: "This request could not be verified." }, 403);
  }
  const cookie = request.headers.get("Cookie");
  const headers = new Headers({ Accept: "application/json", "Content-Type": "application/json" });
  if (scope === "guest") {
    const guest = readGuestSession(cookie, config.secret);
    if (!guest) return respond({ error: "Refresh your guest session to preview this design." }, 401);
    headers.set("X-Guest-Session", guest.token);
  } else {
    const account = readAccountSessionCookie(cookie, config.secret);
    if (!account || account.accessExpiresAt <= Date.now()) {
      return respond({ error: "Sign in to preview this design." }, 401);
    }
    headers.set("Authorization", `Bearer ${account.accessToken}`);
  }

  const input = designCodeInput.safeParse(await readGuestOrdersBody(request, 512));
  if (!input.success) return respond({ error: "Enter a valid Design Code starting with DC-." }, 400);
  try {
    const upstream = await fetch(`${config.baseUrl}/design/drafts/design-code/preview`, {
      method: "POST", body: JSON.stringify(input.data), headers, cache: "no-store", credentials: "omit", redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]),
    });
    if (!upstream.ok) {
      void upstream.body?.cancel().catch(() => undefined);
      if (upstream.status === 401) return respond({ error: "Refresh your session to preview this design." }, 401);
      if (upstream.status === 404) return respond({ error: missingCode }, 404);
      if ([400, 409, 422].includes(upstream.status)) return respond({ error: "This design can no longer be previewed." }, 409);
      if (upstream.status === 429) return respond({ error: "Wait a moment before trying again." }, 429);
      return respond({ error: unavailable }, 502);
    }
    const preview = readDesignCodePreview(await upstream.json());
    return preview ? respond(preview) : respond({ error: missingCode }, 404);
  } catch {
    return respond({ error: unavailable }, 502);
  }
}
