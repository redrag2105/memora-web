import "server-only";

import { fetchFromGateway } from "../server/trusted-client-ip";
import { getPublicApiBaseUrl } from "./deployment-config";

export class MemoraPublicApiError extends Error {
  constructor(readonly status: number, readonly code?: "plan-unpriced") {
    super(`Memora public API returned HTTP ${status}`);
  }
}

async function requestMemoraPublicApi(path: string, body?: Record<string, unknown>, revalidate?: number, signal?: AbortSignal): Promise<unknown> {
  const base = getPublicApiBaseUrl();
  if (!base) throw new MemoraPublicApiError(503);
  const send = revalidate ? fetch : fetchFromGateway;
  const response = await send(`${base}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Accept: "application/json", ...(body !== undefined && { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    ...(revalidate ? { next: { revalidate } } : { cache: "no-store" }),
    credentials: "omit",
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    if (path === "/pricing/estimates" && response.status === 404 && body?.maintenancePlan === "POLISHING_3Y") {
      const reason = await response.json().catch(() => null) as { message?: unknown } | null;
      if (reason?.message === "No effective price is available for maintenance plan POLISHING_3Y") {
        throw new MemoraPublicApiError(404, "plan-unpriced");
      }
    }
    throw new MemoraPublicApiError(response.status);
  }
  return response.json();
}

/** Read public v1 data without forwarding cookies or touching the legacy API base. */
export function readMemoraPublicApi(path: string) {
  return requestMemoraPublicApi(path);
}

/** Cache public catalog descriptors. Inventory and checkout reads use the live reader. */
export function readCachedMemoraCatalog(path: string, signal?: AbortSignal) {
  const catalogRead = /^\/catalog\/(?:collections|templates|materials|resize-policies|gemstone-options)(?:\/|\?|$)/.test(path) ||
    path === "/personalization/soundwave/styles" || path === "/personalization/fingerprint/frames";
  return requestMemoraPublicApi(path, undefined, catalogRead ? 90 : undefined, catalogRead ? undefined : signal);
}

export function calculateMemoraPublicPriceEstimate(
  path: "/catalog/configurations/validate" | "/pricing/estimates",
  body: Record<string, unknown>,
  signal?: AbortSignal,
) {
  return requestMemoraPublicApi(path, body, undefined, signal);
}
