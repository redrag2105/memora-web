import { fetchFromGateway } from "../../../../server/trusted-client-ip.ts";
import { getAccountConfig } from "../../../../server/account/config.ts";
import { isGuestCartEnabled, isGuestConsultationEnabled } from "../../../../server/guest/config.ts";
import { guestSessionCookie, readGuestSession, readGuestSessionOffer } from "../../../../server/guest/session.ts";

const unavailable = "Guest sessions are temporarily unavailable. Try again.";

function json(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (cookie) headers.set("Set-Cookie", cookie);
  return Response.json(data, { status, headers });
}

async function hasPayload(request: Request) {
  if (Number(request.headers.get("Content-Length")) > 0) return true;
  const reader = request.body?.getReader();
  if (!reader) return false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return false;
      if (value.byteLength > 0) return true;
    }
  } catch {
    return true;
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const config = getAccountConfig();
  if (!config || !(isGuestCartEnabled() || isGuestConsultationEnabled())) {
    return json({ error: "Guest sessions are unavailable." }, 404);
  }
  const url = new URL(request.url);
  const origin = config.origin ?? url.origin;
  if (request.headers.get("Origin") !== origin) return json({ error: "This request could not be verified." }, 403);
  const restart = url.searchParams.get("restart") === "1";
  if (url.searchParams.size !== (restart ? 1 : 0) || await hasPayload(request)) {
    return json({ error: "Choose a valid guest session action." }, 400);
  }
  if (!restart && readGuestSession(request.headers.get("Cookie"), config.secret)) return json({ ready: true });

  try {
    const response = await fetchFromGateway(config.baseUrl + "/identities/guest/sessions", {
      method: "POST", headers: { Accept: "application/json" },
      credentials: "omit", cache: "no-store", redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
    });
    if (response.status !== 201) {
      void response.body?.cancel().catch(() => undefined);
      return response.status === 429
        ? json({ error: "Too many guest sessions were requested. Try again shortly." }, 429)
        : json({ error: unavailable }, 502);
    }
    const session = readGuestSessionOffer(await response.json());
    return json({ ready: true }, 200, guestSessionCookie(session, config.secret, origin.startsWith("https:")));
  } catch {
    return json({ error: unavailable }, 502);
  }
}
