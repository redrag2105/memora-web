import { physicalRingId } from "@/lib/my-jewelry-location";
import { getAccountConfig } from "@/server/account/config";
import { readAccountSessionCookie } from "@/server/account/session";

function unavailable(status: number) {
  return Response.json({ code: status === 401 ? "UNAUTHORIZED" : status === 404 ? "NOT_FOUND" : "OWNERSHIP_UNAVAILABLE" }, {
    status, headers: { "Cache-Control": "private, no-store" },
  });
}

export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  if (query.size && (query.size !== 1 || !physicalRingId.safeParse(query.get("physical")).success)) return unavailable(404);
  const config = getAccountConfig();
  if (!config) return unavailable(503);
  const session = readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  if (!session || session.accessExpiresAt <= Date.now()) return unavailable(401);

  // Orders and claim-scoped eligibility do not authorize a physical inventory read.
  return unavailable(503);
}
