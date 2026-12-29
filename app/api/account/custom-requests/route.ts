import { createHash } from "node:crypto";
import { getAccountConfig } from "@/server/account/config";
import { readAccountProfileCookie, readAccountSessionCookie } from "@/server/account/session";
import { customDossierAdapter } from "@/server/custom-dossier";
import { readGuestOrdersBody } from "@/server/guest/orders-http";

function json(body: unknown, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const config = getAccountConfig();
  if (!config || !customDossierAdapter.canSubmit) return json({ state: "unavailable" }, 503);
  if (request.headers.get("Origin") !== (config.origin ?? new URL(request.url).origin)) return json({ state: "denied" }, 403);
  const cookie = request.headers.get("Cookie");
  const session = readAccountSessionCookie(cookie, config.secret);
  const account = session && readAccountProfileCookie(cookie, session, config.secret, config.baseUrl);
  if (!account) return json({ state: "denied" }, 401);

  const digest = createHash("sha256").update(`memora-studio-draft-v1:${account.id}`).digest("hex");
  const body = await readGuestOrdersBody(request, 96 * 1024);
  const result = await customDossierAdapter.submit(`account-${digest}`, body);
  switch (result.state) {
    case "available": return json(result.data, 200);
    case "denied": return json({ state: result.state }, 403);
    case "invalid": return json({ state: result.state }, 422);
    case "recheck": return json({ state: result.state }, 502);
    case "unavailable": return json({ state: result.state }, 503);
  }
}
