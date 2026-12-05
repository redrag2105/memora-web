import { getAccountConfig } from "../../../server/account/config.ts";
import { recoveryCookie, recoveryCredentialPattern, sealRecoveryCredential } from "../../../server/account/recovery.ts";

export function GET(request: Request) {
  const config = getAccountConfig();
  const next = "/account/reset-password";
  const headers = new Headers({ Location: next, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" });
  if (!config) return new Response(null, { status: 303, headers });

  const url = new URL(request.url);
  const tokens = url.searchParams.getAll("token");
  const token = tokens.length === 1 ? tokens[0] : "";
  if (recoveryCredentialPattern.test(token)) {
    const { id, value } = sealRecoveryCredential(token, config.secret);
    headers.set("Location", `${next}#request=${id}`);
    headers.set("Set-Cookie", recoveryCookie(value, (config.origin ?? url.origin).startsWith("https:")));
  }
  return new Response(null, { status: 303, headers });
}
