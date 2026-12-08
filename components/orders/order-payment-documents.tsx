"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { formatVND } from "@/lib/formatters";
import { createPaymentPdf, type PaymentDocument } from "@/lib/prototype/payment-document";
import type { PrototypeOrderRecord } from "@/lib/prototype/orders";
import type { PersonalizedOrder } from "@/lib/prototype/personalized-order";

export function OrderPaymentDocuments({ record, order }: { record: PrototypeOrderRecord; order: PersonalizedOrder }) {
  const [preparing, setPreparing] = useState<string>();
  const [error, setError] = useState<string>();
  const invoice = order.invoice;
  const documents: PaymentDocument[] = [
    ...(invoice ? [{ title: "Final invoice", reference: `${record.orderNumber}-FINAL-${invoice.quoteVersion}`, amount: invoice.total,
      issuedAt: invoice.issuedAt, quoteVersion: invoice.quoteVersion }] : []),
    ...(order.p1Paid > 0 ? [{ title: "Deposit receipt", reference: `${record.orderNumber}-P1`, amount: order.p1Paid,
      issuedAt: record.createdAt, paymentMethod: "PayOS" as const }] : []),
    ...order.payments.filter(({ outcome }) => outcome === "succeeded").map((entry) => ({
      title: "Second payment receipt", reference: entry.id, amount: entry.amount, quoteVersion: entry.quoteVersion,
      issuedAt: entry.at, paymentMethod: "PayOS" as const,
    })),
    ...(order.finalPaymentAttempts ?? []).filter(({ outcome }) => outcome === "succeeded").map((entry) => ({
      title: "Final payment receipt", reference: entry.id, amount: entry.amount, quoteVersion: entry.quoteVersion,
      issuedAt: entry.at, paymentMethod: "PayOS" as const,
    })),
  ];
  if (!documents.length) return null;

  const download = async (entry: PaymentDocument) => {
    setError(undefined);
    setPreparing(entry.reference);
    try {
      const bytes = await createPaymentPdf(record.orderNumber, entry);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${entry.reference.replace(/[^\w-]/g, "-")}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      setError("The document couldn’t be prepared. Please try again.");
    } finally {
      setPreparing(undefined);
    }
  };

  return (
    <details className="min-w-0 space-y-3 rounded-3xl border border-ring-primary/10 bg-white/75 p-5 wrap-anywhere sm:p-7">
      <summary className="cursor-pointer font-serif text-2xl">Payment documents</summary>
      <ul className="divide-y divide-ring-primary/10">
        {documents.map((entry) => (
          <li key={entry.reference} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
            <div className="min-w-0 space-y-1 text-sm">
              <p className="font-medium">{entry.title}{entry.quoteVersion ? ` · Quote v${entry.quoteVersion}` : ""}</p>
              <p className="text-shop-muted">{formatVND(entry.amount)}</p>
            </div>
            <button type="button" aria-label={`Download ${entry.title}${entry.quoteVersion ? ` for quote v${entry.quoteVersion}` : ""}`}
              disabled={!!preparing} onClick={() => void download(entry)}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-ring-primary/15 px-3 py-2 text-xs hover:border-ring-accent disabled:opacity-50">
              <Download aria-hidden size={14} /> {preparing === entry.reference ? "Preparing…" : "PDF"}
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </details>
  );
}
