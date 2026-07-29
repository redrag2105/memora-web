/**
 * API base must include `/api/v1`, e.g. `https://gateway.example.com/api/v1`.
 *
 * Single env: `API_BASE_URL` (Docker/Arcane runtime + local .env).
 * Injected into the browser so deploy does not depend on baked NEXT_PUBLIC_*.
 */

declare global {
  interface Window {
    __BIORING_API_BASE_URL__?: string;
  }
}

const FALLBACK = "http://localhost:3000/api/v1";

function normalizeBase(raw: string): string {
  return raw.replace(/\/+$/, "");
}

/** Resolved on the server (and used to hydrate the client script). */
export function resolveServerApiBaseUrl(): string {
  return normalizeBase(process.env.API_BASE_URL || FALLBACK);
}

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const fromWindow = window.__BIORING_API_BASE_URL__;
    if (fromWindow) return normalizeBase(fromWindow);
  }

  return resolveServerApiBaseUrl();
}

export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base}${suffix}`;
}
