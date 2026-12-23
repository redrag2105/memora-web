import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { gatewayGoogleErrorCode, googleAttemptIdPattern, googleCallbackPath, googleErrorPath } from "../../lib/account-google.ts";
import { accountDestination } from "../../lib/account-destination.ts";
import { cartDestinationLimit } from "../../lib/catalog/order-selection.ts";
import { getAccountConfig } from "./config.ts";
import { accountProfileCookie, accountSessionCookie } from "./session.ts";
import { AccountUpstreamError, createAccountUpstream } from "./upstream.ts";

const cookieName = "memora_account_google_pkce";
const cookieScope = Buffer.from(`${cookieName}:v1`);
const lifetime = 600;
const flowSchema = z.object({ attemptId: z.string().regex(googleAttemptIdPattern), codeVerifier: z.string().regex(/^[A-Za-z0-9_-]{43}$/), expiresAt: z.int(),
  destination: z.string().max(cartDestinationLimit).optional() });
type Flow = z.infer<typeof flowSchema>;
const noStore = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

function sealFlow(flow: Flow, key: Buffer) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(cookieScope);
  const data = Buffer.concat([cipher.update(JSON.stringify(flow), "utf8"), cipher.final()]);
  const value = Buffer.concat([nonce, cipher.getAuthTag(), data]).toString("base64url");
  if (value.length > 3700) throw new Error("The Google sign-in state exceeds the cookie limit");
  return value;
}

function readFlow(cookies: string | null, key: Buffer) {
  const prefix = cookieName + "=";
  const value = cookies?.split(";").map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(prefix))?.slice(prefix.length);
  if (!value || value.length > 3700 || !/^[A-Za-z0-9_-]+$/.test(value)) return;
  const raw = Buffer.from(value, "base64url");
  if (raw.length <= 28 || raw.toString("base64url") !== value) return;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    decipher.setAAD(cookieScope);
    decipher.setAuthTag(raw.subarray(12, 28));
    const flow = flowSchema.parse(JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8")));
    return flow.expiresAt > Date.now() ? flow : undefined;
  } catch {
    return;
  }
}

function flowCookie(origin: string, attemptId: string, value: string, age: number) {
  return `${cookieName}=${value}; Path=${googleCallbackPath}/${attemptId}; Max-Age=${age}; HttpOnly; SameSite=Lax${origin.startsWith("https:") ? "; Secure" : ""}`;
}

function redirect(location: string) {
  return new Response(null, { status: 303, headers: { ...noStore, Location: location } });
}

function errorUrl(code: string, destination?: string) {
  return googleErrorPath + "?" + new URLSearchParams({ error: code, ...(destination && { next: destination }) });
}

export async function startAccountGoogle(request: Request) {
  const query = new URL(request.url).searchParams;
  const destination = accountDestination(query.get("next"));
  const config = getAccountConfig();
  if (!config?.origin) return redirect(errorUrl("google_unavailable", destination));
  if (request.headers.get("Origin") !== config.origin || query.size > Number(query.has("next"))) {
    return new Response(null, { status: 403, headers: noStore });
  }

  try {
    const codeVerifier = randomBytes(32).toString("base64url");
    const codeChallenge = createHash("sha256").update(codeVerifier).digest("base64url");
    const { authorizationUrl, attemptId, expiresIn } = await createAccountUpstream(config)
      .beginGoogle(config.origin + googleCallbackPath, codeChallenge);
    const age = Math.min(lifetime, expiresIn);
    const encoded = sealFlow({ attemptId, codeVerifier, destination, expiresAt: Date.now() + age * 1000 }, config.secret);
    const response = redirect(authorizationUrl);
    response.headers.append("Set-Cookie", flowCookie(config.origin, attemptId, encoded, age));
    return response;
  } catch (cause) {
    const status = cause instanceof AccountUpstreamError ? cause.status : 502;
    const error = status === 429 ? "rate_limited" : status === 400 ? "google_handoff_unavailable" : "google_unavailable";
    return redirect(errorUrl(error, destination));
  }
}

export async function finishAccountGoogle(request: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  const config = getAccountConfig();
  if (!config?.origin) return redirect(errorUrl("google_unavailable"));
  const { origin, secret } = config;
  const { attemptId } = await params;
  const flow = readFlow(request.headers.get("Cookie"), secret);
  if (!flow || flow.attemptId !== attemptId) return redirect(errorUrl("oauth_state_expired"));
  const destination = accountDestination(flow.destination);
  const complete = (location: string) => {
    const response = redirect(location);
    response.headers.append("Set-Cookie", flowCookie(origin, attemptId, "", 0));
    return response;
  };
  const query = new URL(request.url).searchParams;
  const errors = query.getAll("error");
  const codes = query.getAll("code");
  if (errors.length === 1 && codes.length === 0) {
    return complete(errorUrl(gatewayGoogleErrorCode(errors[0]), destination));
  }
  if (errors.length || codes.length !== 1 || !/^[A-Za-z0-9_-]{32,128}$/.test(codes[0])) {
    return complete(errorUrl("sign_in_failed", destination));
  }

  try {
    const { session, user } = await createAccountUpstream(config).exchangeGoogle(attemptId, codes[0], flow.codeVerifier);
    const response = complete(destination ?? "/profile");
    response.headers.append("Set-Cookie", accountSessionCookie(origin, secret, session));
    response.headers.append("Set-Cookie", accountProfileCookie(origin, secret, config.baseUrl, session, user));
    return response;
  } catch (cause) {
    const status = cause instanceof AccountUpstreamError ? cause.status : 502;
    const error = status === 429 ? "rate_limited" : status === 403 ? "staff_google_login_forbidden" :
      status === 401 ? "oauth_state_expired" : "sign_in_failed";
    return complete(errorUrl(error, destination));
  }
}
