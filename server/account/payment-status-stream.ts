import { z } from "zod";
import type { AccountPaymentView } from "../../lib/account-orders.ts";

const invoiceStages = new Set(["DEPOSIT_P1", "MILESTONE_P2", "FINAL_P3", "FULL_PAYMENT"]);
const payosAttempt = z.object({ data: z.object({
  provider: z.literal("PAYOS"),
  expiresAt: z.union([z.literal(""), z.iso.datetime({ offset: true })]).nullish(),
}) });
const successEvent = z.object({ orderId: z.uuid(), transactionId: z.uuid(), status: z.literal("SUCCEEDED") });
const frameLimit = 4_096;
const streamLimit = 32_768;

export function paymentStatusStreamEnabled() {
  return process.env.MEMORA_ACCOUNT_PAYMENT_STATUS_STREAM === "true";
}

export function canWatchPayosAttempt(payload: unknown, payment: AccountPaymentView["payment"]) {
  if (payment.status !== "PENDING" || payment.transactionType !== "PAYMENT" || payment.amount <= 0 ||
      payment.paymentMethod !== "PAYOS" || !invoiceStages.has(payment.paymentStage)) return false;
  const attempt = payosAttempt.safeParse(payload).data?.data;
  return Boolean(attempt && (!attempt.expiresAt || Date.parse(attempt.expiresAt) > Date.now()));
}

function matchingSuccess(frame: string, orderId: string, transactionId: string) {
  const lines = frame.split(/\r?\n/);
  const events = lines.filter((line) => line.startsWith("event:"));
  if (events.length !== 1 || events[0].slice(6).replace(/^ /, "") !== "payment.succeeded") return false;

  const data = lines.filter((line) => line.startsWith("data:")).map((line) => line.slice(5).replace(/^ /, "")).join("\n");
  try {
    const decoded = successEvent.safeParse(JSON.parse(data)).data;
    return decoded?.orderId === orderId && decoded.transactionId === transactionId;
  } catch {
    return false;
  }
}

export async function readPaymentSucceededSignal(response: Response, orderId: string, transactionId: string, signal: AbortSignal) {
  const contentType = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (response.status !== 200 || contentType !== "text/event-stream" || !response.body) {
    void response.body?.cancel().catch(() => undefined);
    return false;
  }

  const reader = response.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener("abort", cancel, { once: true });
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const encoder = new TextEncoder();
  let bytesRead = 0;
  let buffer = "";

  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done || signal.aborted) return false;
      bytesRead += value.byteLength;
      if (bytesRead > streamLimit) return false;
      buffer += decoder.decode(value, { stream: true });

      let boundary = /\r?\n\r?\n/.exec(buffer);
      while (boundary) {
        const frame = buffer.slice(0, boundary.index);
        if (encoder.encode(frame).byteLength > frameLimit) return false;
        if (matchingSuccess(frame, orderId, transactionId)) return true;
        buffer = buffer.slice(boundary.index + boundary[0].length);
        boundary = /\r?\n\r?\n/.exec(buffer);
      }
      // Allow up to three bytes of a line ending that is split across chunks.
      if (encoder.encode(buffer).byteLength > frameLimit + 3) return false;
    }
    return false;
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
    reader.releaseLock();
  }
}
