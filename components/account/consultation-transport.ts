import type { z } from "zod";
import { accountClient } from "@/lib/account-client";
import type { consultationWrite } from "@/lib/account-consultation";

export type ConsultationAudience = "account" | "guest";
type Write = z.infer<typeof consultationWrite>;
export const consultationUnavailable = "Consultation is temporarily unavailable. Please try again.";

export class ConsultationError extends Error {
  constructor(readonly status: number) { super(consultationUnavailable); }
}

export async function requestConsultation<T>(
  audience: ConsultationAudience, schema: z.ZodType<T>, signal: AbortSignal, query: Record<string, string> = {}, write?: Write,
) {
  const params = new URLSearchParams(query);
  const url = `/api/${audience}/consultation${params.size ? `?${params}` : ""}`;
  const request = () => fetch(url, {
    method: write ? "POST" : "GET",
    credentials: "same-origin", redirect: "error", cache: "no-store", signal,
    headers: write ? { "Content-Type": "application/json" } : undefined,
    body: write ? JSON.stringify(write) : undefined,
  });
  let response = await request();
  if (response.status === 401 && audience === "account") {
    const session = await accountClient.recoverSession();
    signal.throwIfAborted();
    if (session.state === "signed-out") throw new ConsultationError(401);
    // A renewed browser session may belong to a different account. Retry reads only.
    if (write) throw new ConsultationError(412);
    response = await request();
  }
  if (!response.ok) throw new ConsultationError(response.status);
  return schema.parse(await response.json());
}
