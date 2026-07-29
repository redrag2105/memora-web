import { cookies } from "next/headers";
import { BoxLogger } from "./box-logger";

const BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000/api"
).replace(/\/+$/, "");

const MAX_RETRIES = 3;
const RETRY_DELAY = 1000;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type FetchClientOptions = RequestInit & {
  withAuthToken?: boolean;
};

export async function fetchClient<T>(
  endpoint: string,
  options: FetchClientOptions = {},
): Promise<T> {
  const { withAuthToken = true, ...requestOptions } = options;
  const url = `${BASE_URL}${endpoint}`;
  const method = (requestOptions.method || "GET").toUpperCase();
  const logger = new BoxLogger(endpoint, method);

  logger.start();
  if (requestOptions.body && typeof requestOptions.body === "string") {
    try {
      logger.payload(JSON.parse(requestOptions.body));
    } catch {
      // not JSON
    }
  }

  const startTime = Date.now();
  const headers = new Headers(requestOptions.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (withAuthToken) {
    try {
      const cookieStore = await cookies();
      const token =
        cookieStore.get("accessToken")?.value ||
        cookieStore.get("access_token")?.value;
      if (token && !headers.has("Authorization")) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    } catch (err) {
      // Ignore static generation/non-request contexts.
      if (
        !(err instanceof Error) ||
        !err.message.includes("outside a request scope")
      ) {
        console.warn("[fetchClient] Failed to read cookies for auth token:", err);
      }
    }
  }

  let attempt = 0;

  while (attempt <= MAX_RETRIES) {
    try {
      const res = await fetch(url, {
        ...requestOptions,
        headers,
      });

      if (res.status >= 500 && method === "GET" && attempt < MAX_RETRIES) {
        attempt++;
        const backoff = RETRY_DELAY * attempt;
        console.warn(
          `[fetchClient] 500+ error on GET ${endpoint}, retrying in ${backoff}ms (attempt ${attempt}/${MAX_RETRIES})...`,
        );
        await delay(backoff);
        continue;
      }

      let data: unknown;
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else {
        data = await res.text();
      }

      logger.response(data, res.status, Date.now() - startTime);

      if (!res.ok) {
        const errorMessage =
          typeof data === "object" && data !== null && (data as any).message
            ? Array.isArray((data as any).message)
              ? (data as any).message.join(", ")
              : (data as any).message
            : res.statusText;
        throw new Error(errorMessage || "Unknown API Error");
      }

      return data as T;
    } catch (err: unknown) {
      const isError = err instanceof Error;
      const errorName = isError ? err.name : "";
      const errorMsg = isError ? err.message : String(err);

      if (
        method === "GET" &&
        attempt < MAX_RETRIES &&
        (errorName === "TypeError" ||
          errorMsg.includes("fetch failed") ||
          errorMsg.includes("network"))
      ) {
        attempt++;
        const backoff = RETRY_DELAY * attempt;
        console.warn(
          `[fetchClient] Network/Unreachable error on GET ${endpoint}, retrying in ${backoff}ms (attempt ${attempt}/${MAX_RETRIES})...`,
        );
        await delay(backoff);
        continue;
      }
      if (attempt >= MAX_RETRIES) break;
      throw err;
    }
  }

  throw new Error(`Max retries reached for ${endpoint}`);
}
