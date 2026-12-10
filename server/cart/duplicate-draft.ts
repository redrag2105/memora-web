import { fetchFromGateway } from "../trusted-client-ip.ts";
import { readCartConflictMessage } from "./stock-conflict.ts";

export class DuplicateDraftUpstreamError extends Error {
  readonly status: number;

  readonly conflict?: string;

  constructor(status: number, conflict?: string) {
    super("The cart copy could not be confirmed.");
    this.status = status;
    this.conflict = conflict;
  }
}

export async function duplicateDraft(
  baseUrl: string, draftId: string, requestId: string, credentials: HeadersInit, signal: AbortSignal,
): Promise<unknown> {
  const url = `${baseUrl}/design/drafts/${draftId}/duplicate`;
  const headers = new Headers(credentials);
  headers.set("Accept", "application/json");
  headers.set("Idempotency-Key", requestId);

  async function send() {
    const response = await fetchFromGateway(url, {
      method: "POST", headers, cache: "no-store", credentials: "omit", redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(7_000)]),
    });
    if (response.status !== 201) {
      if (response.status === 409) throw new DuplicateDraftUpstreamError(409, await readCartConflictMessage(response));
      void response.body?.cancel().catch(() => undefined);
      throw new DuplicateDraftUpstreamError(response.status);
    }
    return response.json() as Promise<unknown>;
  }

  try {
    return await send();
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof DuplicateDraftUpstreamError && error.status < 500) throw error;
    // Repeat the same action when its response may have been lost. BE returns the existing copy for this key.
    return send();
  }
}
