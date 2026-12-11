import type { AccountQuoteSummary } from "@/lib/account-order-quote";

type Attempt = "confirm" | "decline";

export function quoteAttemptKey(scope: "account" | "guest", orderId: string, quote: Pick<AccountQuoteSummary, "id" | "versionNo">) {
  return `memora:quote-attempt:${scope}:${orderId}:${quote.id}:${quote.versionNo}`;
}

export function getQuoteAttempt(key: string): Attempt | undefined {
  try {
    const value = sessionStorage.getItem(key);
    if (value === "confirm" || value === "decline") return value;
  } catch { /* The current view still guards concurrent writes. */ }
}

export function setQuoteAttempt(key: string, attempt?: Attempt) {
  try {
    if (attempt) sessionStorage.setItem(key, attempt);
    else sessionStorage.removeItem(key);
  } catch { /* Storage can be disabled by the browser. */ }
}
