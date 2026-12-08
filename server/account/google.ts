import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";
import { googleCallbackPath, googleErrorPath, googleErrorCode } from "../../lib/account-google.ts";
import { accountDestination } from "../../lib/account-destination.ts";
import { getAccountConfig } from "./config.ts";
import { accountSessionCookie } from "./session.ts";
import { createAccountUpstream } from "./upstream.ts";

const cookieName = "memora_account_google_flow";
const cookieScope = Buffer.from(`${cookieName}:v1`);
const lifetime = 600;
const flowSchema = z.object({ state: z.string().min(1).max(512), cookie: z.string().min(1).max(2400), expiresAt: z.int(),
  destination: z.string().max(512).optional() });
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

function flowCookie(origin: string, value: string, age: number) {
  return `${cookieName}=${value}; Path=${googleCallbackPath}; Max-Age=${age}; HttpOnly; SameSite=Lax${origin.startsWith("https:") ? "; Secure" : ""}`;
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
    const { location, state, cookie } = await createAccountUpstream(config).beginGoogle(config.origin + googleCallbackPath);
    const encoded = sealFlow(flowSchema.parse({ state, cookie, destination, expiresAt: Date.now() + lifetime * 1000 }), config.secret);
    const response = redirect(location);
    response.headers.append("Set-Cookie", flowCookie(config.origin, encoded, lifetime));
    return response;
  } catch {
    return redirect(errorUrl("google_unavailable", destination));
  }
}

export async function finishAccountGoogle(request: Request) {
  const config = getAccountConfig();
  if (!config?.origin) return redirect(errorUrl("google_unavailable"));
  const { origin, secret } = config;
  const complete = (location: string) => {
    const response = redirect(location);
    response.headers.append("Set-Cookie", flowCookie(origin, "", 0));
    return response;
  };
  const flow = readFlow(request.headers.get("Cookie"), secret);
  const query = new URL(request.url).searchParams;
  const states = query.getAll("state");
  if (!flow || states.length !== 1 || states[0] !== flow.state) return redirect(errorUrl("oauth_state_expired"));
  const destination = accountDestination(flow.destination);
  if (query.getAll("error").length === 1 && query.get("error") === "access_denied") {
    return complete(errorUrl("google_cancelled", destination));
  }
  const codes = query.getAll("code");
  if (query.has("error") || codes.length !== 1 || !codes[0] || codes[0].length > 2048) return complete(errorUrl("sign_in_failed", destination));

  try {
    const result = await createAccountUpstream(config).finishGoogle(flow.state, codes[0], flow.cookie, origin);
    const response = complete(result.session ? destination ?? result.location
      : errorUrl(googleErrorCode(new URL(result.location, origin).searchParams.get("error")), destination));
    if (result.session) response.headers.append("Set-Cookie", accountSessionCookie(origin, secret, result.session));
    return response;
  } catch {
    return complete(errorUrl("sign_in_failed", destination));
  }
}
