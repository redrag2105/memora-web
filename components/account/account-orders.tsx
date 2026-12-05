"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { z } from "zod";
import { AccountDocumentDownload } from "@/components/account/account-document-download";
import { AccountOrderQuote } from "@/components/account/account-order-quote";
import { AccountOrderTimelinePanel } from "@/components/account/account-order-timeline";
import { AccountPickupStatus } from "@/components/account/account-pickup-status";
import { AccountRingConstraints } from "@/components/account/account-ring-constraints";
import { AccountSoundwaveUpload } from "@/components/account/account-soundwave-upload";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import {
  accountOrdersPageSchema, accountOrderViewSchema, accountPaymentViewSchema, accountRingHistorySchema, receiptSchema,
  type AccountOrdersPage, type AccountOrderView, type AccountOrderReceipt, type AccountPaymentView, type AccountRingHistory,
} from "@/lib/account-orders";
import { hasPaidSoundwaveDeposit, soundwaveUploadOrderStatus } from "@/lib/account-soundwave";

type Selection = { page: number; orderId?: string; transactionId?: string; paymentId?: string; ringId?: string };
type View = { state: "loading" | "signed-out" } | { state: "error"; message: string } |
  { state: "list"; result: AccountOrdersPage } | { state: "order"; result: AccountOrderView } |
  { state: "receipt"; result: AccountOrderReceipt } | { state: "ring"; result: AccountRingHistory } |
  { state: "payment"; result: AccountPaymentView };

const panelClass = "min-w-0 rounded-2xl border border-ring-primary/12 bg-white/75 p-4 sm:p-6";
const actionClass = "inline-flex w-fit min-w-0 cursor-pointer items-center gap-2 rounded-full border border-ring-primary/20 bg-white px-4 py-2.5 text-sm font-semibold hover:border-ring-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary";
const unavailable = "Orders are temporarily unavailable. Please try again.";
const orderDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });
const orderTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const receiptResponseSchema = z.object({ receipt: receiptSchema });
const errorSchema = z.object({ error: z.string() });
const knownLabels = new Map(Object.entries({
  AWAITING_P1: "Awaiting initial payment", AWAITING_P2: "Awaiting production payment",
  AWAITING_P3: "Awaiting final payment", DELIVERY: "Home delivery", PICKUP: "Store pickup", PAYOS: "PayOS",
  P1: "Initial payment", DEPOSIT_P1: "Initial payment", P2: "Production payment", MILESTONE_P2: "Production payment",
  P3: "Final payment", FINAL_P3: "Final payment", FULL_PAYMENT: "Full payment",
}));
const personalizationLabels = {
  FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave",
  FINGERPRINT_PROCESSING: "Fingerprint", SOUNDWAVE_PROCESSING: "SoundWave",
};

function ringScope(count: number) {
  if (count === 0) return "No rings linked";
  return `${count} ${count === 1 ? "ring" : "rings"}`;
}

function label(code: string) {
  return knownLabels.get(code) ?? code.toLowerCase().replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
}

function money(amount: number, currency: string) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(amount);
}

async function requestOrders(target: Selection, signal: AbortSignal): Promise<View> {
  const query = new URLSearchParams(target.orderId ? { order: target.orderId } : { page: String(target.page) });
  if (target.transactionId) query.set("receipt", target.transactionId);
  if (target.paymentId) query.set("payment", target.paymentId);
  if (target.ringId) query.set("ring", target.ringId);
  const request = () => fetch(`/api/account/orders?${query}`, { cache: "no-store", credentials: "same-origin", signal });
  let response = await request();
  if (response.status === 401) {
    const session = await accountClient.session();
    signal.throwIfAborted();
    if (session.state === "signed-out") return { state: "signed-out" };
    response = await request();
  }
  const payload: unknown = await response.json();
  if (!response.ok) {
    const error = errorSchema.safeParse(payload);
    return { state: "error", message: error.success ? error.data.error : unavailable };
  }
  if (target.transactionId) return { state: "receipt", result: receiptResponseSchema.parse(payload).receipt };
  if (target.paymentId) {
    const result = accountPaymentViewSchema.parse(payload);
    if (result.order.id !== target.orderId || result.payment.id !== target.paymentId) throw new Error(unavailable);
    return { state: "payment", result };
  }
  if (target.ringId) {
    const result = accountRingHistorySchema.parse(payload);
    if (result.order.id !== target.orderId || result.ring.id !== target.ringId) throw new Error(unavailable);
    return { state: "ring", result };
  }
  if (target.orderId) {
    const result = accountOrderViewSchema.parse(payload);
    if (result.order.id !== target.orderId) throw new Error(unavailable);
    return { state: "order", result };
  }
  const result = accountOrdersPageSchema.parse(payload);
  if (result.page !== target.page) throw new Error(unavailable);
  return { state: "list", result };
}

function Info({ caption, children }: { caption: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="font-medium">{caption}</dt><dd className="mt-1 wrap-anywhere">{children}</dd></div>;
}

function LineItems({ items, currency }: {
  items: { componentType: string; description?: string | null; quantity: number; unitAmount: number; lineAmount: number }[];
  currency: string;
}) {
  return items.length > 0 && (
    <ul className="mt-3 grid divide-y divide-ring-primary/12 border-y border-ring-primary/12">
      {items.map((item, index) => (
        <li key={index} className="flex flex-wrap items-start justify-between gap-x-5 gap-y-1 py-2 text-sm">
          <div className="min-w-0 wrap-anywhere">
            {item.description ?? label(item.componentType)}
            <span className="block text-ring-primary/75">{item.quantity} × {money(item.unitAmount, currency)}</span>
          </div>
          <span className="shrink-0 font-medium">{money(item.lineAmount, currency)}</span>
        </li>
      ))}
    </ul>
  );
}

function Records<T>({ title, record, empty, children }: {
  title: string;
  record: { state: "ready"; value: T } | { state: "absent" | "unavailable" };
  empty: string;
  children: (value: T) => ReactNode;
}) {
  return (
    <section className={panelClass}>
      <h3 className="text-lg font-semibold">{title}</h3>
      {record.state === "unavailable" ? <p className="mt-2 text-sm">This section is temporarily unavailable.</p>
        : record.state === "ready" && (!Array.isArray(record.value) || record.value.length) ? children(record.value)
        : <p className="mt-2 text-sm">{empty}</p>}
    </section>
  );
}

function NextPayment({ record }: { record: AccountOrderView["nextPayment"] }) {
  if (record.state === "absent") return null;
  return (
    <section className={`${panelClass} mt-4`}>
      <h3 className="text-lg font-semibold">Next payment</h3>
      {record.state === "ready" ? (
        <>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <Info caption="Payment stage">{label(record.value.stage)}</Info>
            <Info caption="Amount due">{money(record.value.amountDue, record.value.currency)}</Info>
            <Info caption="Amount credited">{money(record.value.paidAmount, record.value.currency)}</Info>
            <Info caption="Order total">{money(record.value.orderTotal, record.value.currency)}</Info>
            {record.value.expiresAt && <Info caption="Payment deadline">{orderTime.format(new Date(record.value.expiresAt))}</Info>}
            {record.value.pendingAttempt && <Info caption="Payment status">Attempt pending</Info>}
          </dl>
          {record.value.amountDue > 0 && !record.value.canPay && (
            <p className="mt-3 text-sm">Payment is currently unavailable for this stage.</p>
          )}
        </>
      ) : <p className="mt-2 text-sm">This section is temporarily unavailable.</p>}
    </section>
  );
}

function OrderRecords({ result, openReceipt, openPayment }: {
  result: AccountOrderView; openReceipt: (transactionId: string) => void; openPayment: (transactionId: string) => void;
}) {
  return (
    <div className="mt-4 grid gap-3">
      <Records title="Personalization consent" record={result.consents} empty="No consent records are available.">
        {(consents) => (
          <ul className="mt-2 grid divide-y divide-ring-primary/12">
            {consents.map((consent, index) => (
              <li key={index} className="py-3 text-sm">
                <p className="font-medium">{personalizationLabels[consent.consentType]} · {label(consent.status)} · {ringScope(consent.ringCount)}</p>
                <p className="mt-1 text-ring-primary/75">Accepted {orderTime.format(new Date(consent.acceptedAt))}</p>
                {consent.revokedAt && <p className="mt-1 text-ring-primary/75">Revoked {orderTime.format(new Date(consent.revokedAt))}</p>}
              </li>
            ))}
          </ul>
        )}
      </Records>
      <Records title="Personalization sources" record={result.personalizationSources} empty="No personalization sources are available.">
        {(sources) => (
          <ul className="mt-2 grid divide-y divide-ring-primary/12">
            {sources.map((source, index) => (
              <li key={index} className="py-3 text-sm">
                <p className="font-medium">{personalizationLabels[source.sourceType]} · {source.status === "ACCEPTED" ? "Uploaded" : label(source.status)} · {ringScope(source.ringCount)}</p>
                {source.acceptedAt && <p className="mt-1 text-ring-primary/75">Received {orderTime.format(new Date(source.acceptedAt))}</p>}
              </li>
            ))}
          </ul>
        )}
      </Records>
      <Records title="Quotes" record={result.quotes} empty="No published quotes are available.">
        {(quotes) => (
          <ul className="mt-2 grid divide-y divide-ring-primary/12">
            {quotes.map((quote) => (
              <li key={quote.id} className="py-3">
                <AccountOrderQuote orderId={result.order.id} quote={quote} buttonClass={actionClass} />
              </li>
            ))}
          </ul>
        )}
      </Records>
      <Records title="Final confirmations" record={result.confirmations} empty="No final confirmations are available.">
        {(confirmations) => (
          <ul className="mt-2 grid divide-y divide-ring-primary/12">
            {confirmations.map((confirmation) => (
              <li key={confirmation.id} className="py-3 text-sm wrap-anywhere">
                <p className="font-medium">{confirmation.quoteNo} · {label(confirmation.status)}</p>
                <p className="mt-1 text-ring-primary/75">Confirmed {orderTime.format(new Date(confirmation.confirmedAt))}</p>
                {confirmation.invalidatedAt && <p className="mt-1 text-ring-primary/75">Invalidated {orderTime.format(new Date(confirmation.invalidatedAt))}</p>}
              </li>
            ))}
          </ul>
        )}
      </Records>
      <Records title="Payment activity" record={result.payments} empty="No payment transactions are available.">
        {(payments) => (
          <ul className="mt-2 grid divide-y divide-ring-primary/12">
            {payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                <div className="min-w-0 wrap-anywhere">
                  <p className="font-medium">{label(payment.paymentStage)} · {label(payment.transactionType)} · {label(payment.status)}</p>
                  <p className="mt-1 text-ring-primary/75">{money(payment.amount, payment.currency)} · {orderTime.format(new Date(payment.completedAt ?? payment.requestedAt))}</p>
                  {payment.paymentMethod && <p className="mt-1 text-ring-primary/75">{label(payment.paymentMethod)}</p>}
                  {payment.receiptNo && <p className="mt-1 text-ring-primary/75">Receipt {payment.receiptNo}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={actionClass} onClick={() => openPayment(payment.id)}>View payment details</button>
                  {payment.status === "SUCCEEDED" && payment.transactionType === "PAYMENT" && payment.amount > 0 && (
                    <button type="button" className={actionClass} onClick={() => openReceipt(payment.id)}>View receipt</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Records>
      <Records title="Invoice summary" record={result.invoice} empty="An invoice summary is not available yet.">
        {(invoice) => (
          <>
            <p className="mt-2 text-sm font-medium wrap-anywhere">{invoice.invoiceNo} · {orderDate.format(new Date(invoice.issuedAt))}</p>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <Info caption="Total">{money(invoice.totalAmount, invoice.currency)}</Info>
              <Info caption="Paid">{money(invoice.totalPaidAmount, invoice.currency)}</Info>
              <Info caption="Remaining">{money(invoice.remainingAmount, invoice.currency)}</Info>
            </dl>
            <LineItems items={invoice.items} currency={invoice.currency} />
            <AccountDocumentDownload orderId={result.order.id} className={actionClass} />
          </>
        )}
      </Records>
    </div>
  );
}

export function AccountOrders({ soundwaveEnabled = false }: { soundwaveEnabled?: boolean }) {
  const [selection, setSelection] = useState<Selection>({ page: 1 });
  const [view, setView] = useState<View>({ state: "loading" });
  const [uploadOpen, setUploadOpen] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  const load = useCallback((target: Selection) => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    requestOrders(target, controller.signal).then(
      (next) => { if (!controller.signal.aborted) setView(next); },
      () => { if (!controller.signal.aborted) setView({ state: "error", message: unavailable }); },
    );
  }, []);

  useEffect(() => {
    load(selection);
    return () => activeRequest.current?.abort();
  }, [load, selection]);

  useEffect(() => {
    function recheck() {
      if (uploadOpen) return;
      setView({ state: "loading" });
      load(selection);
    }
    function onMessage(event: MessageEvent<unknown>) {
      if (event.data !== accountSessionChanged) return;
      activeRequest.current?.abort();
      setUploadOpen(false);
      setView({ state: "loading" });
      setSelection({ page: 1 });
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        setUploadOpen(false);
        setView({ state: "loading" });
        load(selection);
      }
    }
    const channel = getAccountSessionChannel();
    channel?.addEventListener("message", onMessage);
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      channel?.removeEventListener("message", onMessage);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [load, selection, uploadOpen]);

  useEffect(() => {
    if (view.state !== "loading" && moveFocus.current) {
      moveFocus.current = false;
      heading.current?.focus();
    }
  }, [view]);

  function select(target: Selection) {
    activeRequest.current?.abort();
    moveFocus.current = true;
    setUploadOpen(false);
    setView({ state: "loading" });
    setSelection(target);
  }

  const back = selection.transactionId || selection.paymentId || selection.ringId
    ? { text: "Back to order", target: { page: selection.page, orderId: selection.orderId } }
    : { text: "Back to orders", target: { page: selection.page } };
  const backButton = () => (
    <button type="button" className={actionClass} onClick={() => select(back.target)}>
      <ArrowLeft size={16} aria-hidden /> {back.text}
    </button>
  );
  const activeConsents = view.state === "order" && view.result.consents.state === "ready"
    ? view.result.consents.value.filter(({ status }) => status === "ACCEPTED")
    : [];
  const [consent] = activeConsents;
  const availableForUpload = soundwaveEnabled && view.state === "order" &&
    view.result.order.status === soundwaveUploadOrderStatus && view.result.rings.length === 1 &&
    activeConsents.length === 1 && consent.consentType === "SOUNDWAVE_PROCESSING" &&
    consent.ringCount === 1 && consent.revokedAt === null &&
    view.result.personalizationSources.state === "ready" && view.result.personalizationSources.value.length === 0 &&
    view.result.payments.state === "ready" && hasPaidSoundwaveDeposit(view.result.payments.value);

  return (
    <section className="mt-6" aria-busy={view.state === "loading"}>
      {view.state === "loading" && <p role="status">Loading orders…</p>}
      {view.state === "signed-out" && (
        <div className={panelClass}>
          <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">Sign in to view your orders</h2>
          <Link href="/account" className={`${actionClass} mt-4`}>Go to Account</Link>
        </div>
      )}
      {view.state === "error" && (
        <div className={panelClass}>
          <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold">Could not load this page</h2>
          <p role="alert" className="mt-2 text-sm">{view.message}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className={actionClass} onClick={() => select({ ...selection })}>Try again</button>
            {selection.orderId && backButton()}
          </div>
        </div>
      )}
      {view.state === "list" && (
        <>
          <h2 ref={heading} tabIndex={-1} className="mb-3 text-lg font-semibold">Your orders</h2>
          {view.result.orders.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {view.result.orders.map((order) => (
                <li key={order.id} className={panelClass}>
                  <h3 className="font-semibold wrap-anywhere">{order.orderNo}</h3>
                  <p className="mt-1 text-sm">{label(order.status)} · {orderDate.format(new Date(order.createdAt))}</p>
                  <p className="mt-1 text-sm">{order.itemsCount} {order.itemsCount === 1 ? "ring" : "rings"} · {money(order.totalAmount, order.currency)}</p>
                  <button type="button" className={`${actionClass} mt-4`} aria-label={`View order ${order.orderNo}`}
                    onClick={() => select({ page: view.result.page, orderId: order.id })}>
                    View order <ArrowRight size={16} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className={panelClass}>{view.result.page === 1 ? "You have no orders in this account yet." : "There are no orders on this page."}</p>}
          {(view.result.totalPages > 1 || view.result.page > 1) && (
            <nav aria-label="Order history pages" className="mt-5 flex flex-wrap items-center gap-3">
              {view.result.page > 1 && <button type="button" className={actionClass} onClick={() => select({ page: view.result.page - 1 })}>Previous</button>}
              <span className="text-sm">Page {view.result.page}</span>
              {view.result.page < view.result.totalPages && <button type="button" className={actionClass} onClick={() => select({ page: view.result.page + 1 })}>Next</button>}
            </nav>
          )}
        </>
      )}
      {view.state === "order" && (
        <>
          <div className={panelClass}>
            {backButton()}
            <h2 ref={heading} tabIndex={-1} className="mt-4 text-lg font-semibold wrap-anywhere">Order {view.result.order.orderNo}</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <Info caption="Status">{label(view.result.order.status)}</Info>
              <Info caption="Placed">{orderDate.format(new Date(view.result.order.createdAt))}</Info>
              {view.result.order.fulfillmentMode && <Info caption="Receiving method">{label(view.result.order.fulfillmentMode)}</Info>}
              <Info caption="Last updated">{orderTime.format(new Date(view.result.order.updatedAt))}</Info>
            </dl>
          </div>
          <NextPayment record={view.result.nextPayment} />
          <AccountOrderTimelinePanel key={view.result.order.id} orderId={view.result.order.id}
            buttonClass={actionClass} panelClass={`${panelClass} mt-4`} />
          {view.result.storeHandoverStatusAvailable && (
            <AccountPickupStatus key={view.result.order.id} orderId={view.result.order.id} buttonClass={actionClass} panelClass={`${panelClass} mt-4`} />
          )}
          {view.result.rings.length > 0 && (
            <section className={`${panelClass} mt-4`}>
              <h3 className="text-lg font-semibold">Rings in this order</h3>
              <ul className="mt-2 divide-y divide-ring-primary/12">
                {view.result.rings.map((ring) => (
                  <li key={ring.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <p className="min-w-0 wrap-anywhere"><span className="font-semibold">Ring {ring.itemNo}</span> · {ring.templateName}</p>
                    <button type="button" className={actionClass} aria-label={`View version history for ring ${ring.itemNo}`}
                      onClick={() => select({ ...selection, ringId: ring.id })}>
                      View version history
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {availableForUpload && (
            <section className={`${panelClass} mt-4`} aria-label="SoundWave audio upload">
              <button type="button" className={actionClass} aria-expanded={uploadOpen} onClick={() => setUploadOpen((current) => !current)}>
                {uploadOpen ? "Close audio upload" : "Add SoundWave audio"}
              </button>
              {uploadOpen && <AccountSoundwaveUpload orderId={view.result.order.id} refresh={() => select({ ...selection })} />}
            </section>
          )}
          <OrderRecords result={view.result} openReceipt={(transactionId) => select({ ...selection, transactionId })}
            openPayment={(paymentId) => select({ ...selection, paymentId })} />
        </>
      )}
      {view.state === "receipt" && selection.orderId && selection.transactionId && (
        <div className={panelClass}>
          {backButton()}
          <h2 ref={heading} tabIndex={-1} className="mt-4 text-lg font-semibold wrap-anywhere">Receipt {view.result.receiptNo}</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <Info caption="Order">{view.result.orderNo}</Info>
            <Info caption="Payment">{label(view.result.paymentStage)}</Info>
            <Info caption="Amount">{money(view.result.amount, view.result.currency)}</Info>
            <Info caption="Method">{label(view.result.paymentMethod)}</Info>
            <Info caption="Paid">{orderTime.format(new Date(view.result.completedAt))}</Info>
            <Info caption="Receipt issued">{orderTime.format(new Date(view.result.issuedAt))}</Info>
          </dl>
          <AccountDocumentDownload orderId={selection.orderId} transactionId={selection.transactionId} className={actionClass} />
        </div>
      )}
      {view.state === "payment" && (
        <div className={panelClass}>
          {backButton()}
          <h2 ref={heading} tabIndex={-1} className="mt-4 text-lg font-semibold">Payment details</h2>
          <p className="mt-1 text-sm text-ring-primary/75 wrap-anywhere">Order {view.result.order.orderNo}</p>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <Info caption="Payment stage">{label(view.result.payment.paymentStage)}</Info>
            <Info caption="Type">{label(view.result.payment.transactionType)}</Info>
            <Info caption="Status">{label(view.result.payment.status)}</Info>
            <Info caption="Amount">{money(view.result.payment.amount, view.result.payment.currency)}</Info>
            {view.result.payment.paymentMethod && <Info caption="Method">{label(view.result.payment.paymentMethod)}</Info>}
            <Info caption="Requested">{orderTime.format(new Date(view.result.payment.requestedAt))}</Info>
            {view.result.payment.completedAt && <Info caption="Completed">{orderTime.format(new Date(view.result.payment.completedAt))}</Info>}
            {view.result.payment.failedAt && <Info caption="Failed">{orderTime.format(new Date(view.result.payment.failedAt))}</Info>}
            {view.result.payment.receiptNo && <Info caption="Receipt">{view.result.payment.receiptNo}</Info>}
            {view.result.payment.receiptIssuedAt && <Info caption="Receipt issued">{orderTime.format(new Date(view.result.payment.receiptIssuedAt))}</Info>}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={actionClass} onClick={() => select({ ...selection })}>Refresh payment status</button>
            {view.result.payment.status === "SUCCEEDED" && view.result.payment.transactionType === "PAYMENT" && view.result.payment.amount > 0 && (
              <button type="button" className={actionClass}
                onClick={() => select({ ...selection, paymentId: undefined, transactionId: view.result.payment.id })}>
                View receipt
              </button>
            )}
          </div>
        </div>
      )}
      {view.state === "ring" && (
        <div className={panelClass}>
          {backButton()}
          <h2 ref={heading} tabIndex={-1} className="mt-4 text-lg font-semibold wrap-anywhere">Ring {view.result.ring.itemNo} version history</h2>
          <p className="mt-1 text-sm text-ring-primary/75 wrap-anywhere">Order {view.result.order.orderNo} · {view.result.ring.templateName}</p>
          <ol className="mt-3 divide-y divide-ring-primary/12">
            {view.result.versions.map((version) => (
              <li key={version.id} className="py-3 text-sm">
                <h3 className="font-semibold">Version {version.versionNo}{version.isCurrent ? " · Current version" : ""}</h3>
                <p className="mt-1 text-ring-primary/75">Created {orderTime.format(new Date(version.createdAt))}</p>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Info caption="Ring">{version.templateName}</Info>
                  <Info caption="Material">{version.materialName}</Info>
                  <Info caption="Size">{version.targetSize}</Info>
                  <Info caption="Personalization">{version.personalizationPackage === "NONE"
                    ? "No personalization" : personalizationLabels[version.personalizationPackage]}</Info>
                </dl>
                {version.isCurrent && version.personalizationPackage === "FINGERPRINT" && (
                  <AccountRingConstraints orderId={view.result.order.id} ringId={view.result.ring.id} versionId={version.id}
                    buttonClass={actionClass} />
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
