"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { accountQuoteDetailSchema, type AccountQuoteSummary } from "@/lib/account-order-quote";

type QuoteDetail = z.output<typeof accountQuoteDetailSchema>;
type QuoteView = { state: "idle" | "loading" } |
  { state: "error"; message: string } | { state: "ready"; detail: QuoteDetail };

const unavailable = "Quote details are temporarily unavailable. Please try again.";
const errorSchema = z.object({ error: z.string() });
const formatTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

function label(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/^./, (character) => character.toUpperCase());
}

function QuoteBreakdown({ detail }: { detail: QuoteDetail }) {
  const { quote, lines } = detail;
  const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: quote.currency });
  const totals = [
    { label: "Subtotal", amount: quote.subtotalAmount },
    { label: "Delivery", amount: quote.deliveryAmount },
    ...(quote.adjustmentAmount === 0 ? [] : [{ label: "Adjustment", amount: quote.adjustmentAmount }]),
    { label: "Quote total", amount: quote.totalAmount },
  ];

  return (
    <div className="mt-3 min-w-0 text-sm">
      {lines.length === 0 ? <p className="mt-2">This quote has no itemized charges.</p> : (
        <ul className="mt-3 grid divide-y divide-ring-primary/12 border-y border-ring-primary/12">
          {lines.map((line, index) => (
            <li key={index} className="flex flex-wrap items-start justify-between gap-x-5 gap-y-1 py-2">
              <div className="min-w-0 wrap-anywhere">
                {line.ringNumber && <span className="mr-2 font-semibold">Ring {line.ringNumber}</span>}
                {line.description?.trim() || label(line.componentType)}
                <span className="block text-ring-primary/75">{line.quantity} × {money.format(line.unitAmount)}</span>
              </div>
              <span className="font-medium">{money.format(line.lineAmount)}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        {totals.map((total) => (
          <div key={total.label} className="min-w-0 wrap-anywhere">
            <dt className={total.label === "Quote total" ? "font-semibold" : "font-medium"}>{total.label}</dt>
            <dd>{money.format(total.amount)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function AccountOrderQuote({ orderId, quote, buttonClass }: {
  orderId: string; quote: AccountQuoteSummary; buttonClass: string;
}) {
  const [view, setView] = useState<QuoteView>({ state: "idle" });
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => activeRequest.current?.abort(), []);

  async function readQuote() {
    if (activeRequest.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    activeRequest.current = controller;
    setView({ state: "loading" });
    const query = new URLSearchParams({ order: orderId, quote: quote.id, quoteVersion: String(quote.versionNo) });
    const request = () => fetch(`/api/account/orders?${query}`, {
      signal, credentials: "same-origin", cache: "no-store", redirect: "error",
    });
    try {
      let response = await request();
      if (response.status === 401 && (await accountClient.session()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setView({ state: "error", message: errorSchema.safeParse(payload).data?.error ?? unavailable });
        return;
      }
      const detail = accountQuoteDetailSchema.parse(payload);
      if (detail.quote.id !== quote.id || detail.quote.versionNo !== quote.versionNo) throw new Error(unavailable);
      setView({ state: "ready", detail });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      activeRequest.current = null;
    }
  }

  const recordedAt = quote.issuedAt ?? quote.createdAt;
  const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: quote.currency });
  const actionLabel = view.state === "ready" ? "Refresh quote details" : "View quote details";
  const status = view.state === "ready" ? view.detail.quote.status : quote.status;
  return (
    <div className="min-w-0 wrap-anywhere">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 text-sm">
          <p className="font-medium">{label(quote.quoteType)} quote {quote.quoteNo} · Version {quote.versionNo}</p>
          <p className="mt-1 text-ring-primary/75">{money.format(quote.totalAmount)} · {label(status)}</p>
          <p className="mt-1 text-ring-primary/75">
            {quote.issuedAt ? "Issued" : "Created"} <time dateTime={recordedAt}>{formatTime.format(new Date(recordedAt))}</time> (Vietnam time)
          </p>
        </div>
        <button type="button" className={`${buttonClass} disabled:cursor-default disabled:opacity-60`}
          disabled={view.state === "loading"} onClick={() => void readQuote()}
          aria-label={`${actionLabel} for ${quote.quoteNo}, version ${quote.versionNo}`}>
          {actionLabel}
        </button>
      </div>
      <div aria-busy={view.state === "loading"}>
        {view.state === "loading" && <p className="mt-2 text-sm" role="status">Loading quote details…</p>}
        {view.state === "error" && <p className="mt-2 text-sm text-red-800" role="alert">{view.message}</p>}
        {view.state === "ready" && <QuoteBreakdown detail={view.detail} />}
      </div>
    </div>
  );
}
