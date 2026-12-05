import "server-only";

import { getPublicApiBaseUrl } from "./deployment-config";

export class MemoraPublicApiError extends Error {
  constructor(readonly status: number) {
    super(`Memora public API returned HTTP ${status}`);
  }
}

async function requestMemoraPublicApi(path: string, body?: Record<string, unknown>): Promise<unknown> {
  const base = getPublicApiBaseUrl();
  if (!base) throw new MemoraPublicApiError(503);
  const response = await fetch(`${base}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Accept: "application/json", ...(body !== undefined && { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new MemoraPublicApiError(response.status);
  }
  return response.json();
}

/** Read public v1 data without forwarding cookies or touching the legacy API base. */
export function readMemoraPublicApi(path: string) {
  return requestMemoraPublicApi(path);
}

export function isMemoraPublicPriceEstimatesEnabled() {
  return process.env.MEMORA_PUBLIC_PRICE_ESTIMATES === "true";
}

export function isMemoraPublicStandardStoneEstimatesEnabled() {
  return isMemoraPublicPriceEstimatesEnabled() && process.env.MEMORA_PUBLIC_STANDARD_STONE_ESTIMATES === "true";
}

export function calculateMemoraPublicPriceEstimate(
  path: "/catalog/configurations/validate" | "/pricing/estimates",
  body: Record<string, unknown>,
) {
  return requestMemoraPublicApi(path, body);
}
