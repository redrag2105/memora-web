import { getConsultationAccountConfig } from "../../../../server/account/consultation-config.ts";
import { readAccountSessionCookie } from "../../../../server/account/session.ts";
import { handleConsultation } from "../../../../server/consultation.ts";

export const maxDuration = 35;

function consult(request: Request, writing: boolean) {
  const config = getConsultationAccountConfig();
  const session = config && readAccountSessionCookie(request.headers.get("Cookie"), config.secret);
  const actor = session && { token: session.accessToken, expiresAt: session.accessExpiresAt };
  return handleConsultation(request, writing, { audience: "account", config, actor });
}

export function GET(request: Request) {
  return consult(request, false);
}

export function POST(request: Request) {
  return consult(request, true);
}
