import { createHmac } from "node:crypto";
import { isIP } from "node:net";

/** The deployment ingress must overwrite this header and prevent direct public access to Next. */
export async function trustedGatewayHeaders(incoming?: Pick<Headers, "get">): Promise<Record<string, string>> {
  const secret = process.env.TRUSTED_CLIENT_IP_SECRET?.trim();
  if (!secret || secret.length < 32) return {};
  const source = incoming ?? await import("next/headers.js").then(({ headers }) => headers()).catch(() => undefined);
  const ip = source?.get("cf-connecting-ip")?.trim();
  if (!ip || !isIP(ip) || ip.includes("%")) return {};
  const timestamp = String(Math.floor(Date.now() / 1000));
  return {
    "x-memora-client-ip": ip,
    "x-memora-client-ip-ts": timestamp,
    "x-memora-client-ip-sig": createHmac("sha256", secret).update(`${ip}.${timestamp}`).digest("hex"),
  };
}

/** Use only for requests addressed to the configured Memora Gateway. */
export async function fetchFromGateway(url: string, init: RequestInit) {
  const signed = await trustedGatewayHeaders();
  if (!Object.keys(signed).length) return fetch(url, init);
  const headers = new Headers(init.headers);
  for (const [key, value] of Object.entries(signed)) headers.set(key, value);
  return fetch(url, { ...init, redirect: "error", headers });
}
