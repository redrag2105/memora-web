import { getAccountConfig } from "../../../../server/account/config.ts";
import { handleConsultation } from "../../../../server/consultation.ts";
import { isGuestConsultationEnabled } from "../../../../server/guest/config.ts";
import { readGuestSession } from "../../../../server/guest/session.ts";

export const maxDuration = 35;

function consult(request: Request, writing: boolean) {
  const config = isGuestConsultationEnabled() ? getAccountConfig() : null;
  const actor = config && readGuestSession(request.headers.get("Cookie"), config.secret);
  return handleConsultation(request, writing, { audience: "guest", config, actor });
}

export function GET(request: Request) {
  return consult(request, false);
}

export function POST(request: Request) {
  return consult(request, true);
}
