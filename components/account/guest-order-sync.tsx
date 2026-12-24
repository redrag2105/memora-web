"use client";

import { useEffect, useRef, useState } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Button } from "@/components/ui/button";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { FolioPaper } from "@/components/ui/folio";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import folio from "@/components/ui/folio-controls.module.css";
import { PriceAmount } from "@/components/ui/price-amount";
import { orderMoney } from "./orders/order-detail-layout";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { guestOrderSyncApi, guestOrderSyncHref, guestOrderSyncPage, guestOrderSyncResult, guestOrderSyncStatus,
  type GuestOrderSyncPage } from "@/lib/guest-order-sync";
import { cn } from "@/lib/utils";

async function read(path: string, signal: AbortSignal, body?: object) {
  const request = () => fetch(guestOrderSyncApi + path, {
    cache: "no-store", credentials: "same-origin", redirect: "error", signal,
    ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  let response = await request();
  if (!body && response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
    signal.throwIfAborted();
    response = await request();
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(typeof data?.error === "string" ? data.error : "Guest orders could not be checked.");
  return data as unknown;
}

export function GuestOrderSyncLink({ returnTo, notice = false }: { returnTo?: string; notice?: boolean }) {
  const [pending, setPending] = useState<{ orderCount?: number }>();
  useEffect(() => {
    let request: AbortController | undefined;
    const refresh = () => {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      void read("", controller.signal).then((value) => {
        const status = guestOrderSyncStatus.parse(value);
        if (!controller.signal.aborted) setPending(status.status === "PENDING" ? status : undefined);
      }).catch(() => { if (!controller.signal.aborted) setPending(undefined); });
    };
    refresh();
    const channel = notice ? getAccountSessionChannel() : null;
    const receive = ({ data }: MessageEvent<unknown>) => { if (data === accountSessionChanged) refresh(); };
    channel?.addEventListener("message", receive);
    return () => { request?.abort(); channel?.removeEventListener("message", receive); };
  }, [notice]);
  if (!pending) return null;
  if (notice) return <section aria-label="Guest orders" className="mt-7 border-t border-customer-border/75 pt-5">
    <h2 className="font-serif text-2xl leading-tight font-semibold">Link guest orders</h2>
    <p className="mt-1 text-sm leading-relaxed text-customer-muted">{pending.orderCount
      ? `${pending.orderCount} guest ${pending.orderCount === 1 ? "order is" : "orders are"} available to link to your account.`
      : "You have guest orders available to link to your account."}</p>
    <Button asChild variant="customer-secondary" size="customer" className={cn(folio.action, "mt-3")}>
      <Link href={guestOrderSyncHref(returnTo)}>Review guest orders</Link>
    </Button>
  </section>;
  return <Link className="w-fit font-semibold underline underline-offset-4" href={guestOrderSyncHref(returnTo)}>
    Sync guest orders{pending.orderCount ? ` (${pending.orderCount})` : ""}
  </Link>;
}

export function GuestOrderSync({ returnTo }: { returnTo: string }) {
  const [page, setPage] = useState(1);
  const [review, setReview] = useState<GuestOrderSyncPage>();
  const [status, setStatus] = useState<"loading" | "ready" | "signed-out" | "none" | "syncing" | "done" | "error">("loading");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const requestId = useRef<string | undefined>(undefined);
  const write = useRef<AbortController | undefined>(undefined);
  const resultHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const request = new AbortController();
    void (async () => {
      try {
        const session = await accountClient.session();
        if (request.signal.aborted) return;
        if (session.state !== "signed-in") { setStatus("signed-out"); return; }
        const pending = guestOrderSyncStatus.parse(await read("", request.signal));
        if (pending.status !== "PENDING") { setStatus("none"); return; }
        const current = guestOrderSyncPage.parse(await read("?page=" + page, request.signal));
        if (!request.signal.aborted) { setReview(current); setStatus("ready"); }
      } catch (failure) {
        if (!request.signal.aborted) {
          setError(failure instanceof Error ? failure.message : "Guest orders could not be checked.");
          setStatus("error");
        }
      }
    })();
    return () => request.abort();
  }, [page, retry]);

  useEffect(() => () => write.current?.abort(), []);
  useEffect(() => { if (status === "done") resultHeading.current?.focus(); }, [status]);

  async function sync() {
    if (!review || write.current) return false;
    const request = new AbortController();
    write.current = request;
    requestId.current ??= crypto.randomUUID();
    setStatus("syncing");
    setError("");
    try {
      guestOrderSyncResult.parse(await read("", request.signal, { requestId: requestId.current, review: review.review }));
      request.signal.throwIfAborted();
      getAccountSessionChannel()?.postMessage(accountSessionChanged);
      window.dispatchEvent(new Event(accountSessionChanged));
      setStatus("done");
      return true;
    } catch (failure) {
      if (!request.signal.aborted) {
        setError(failure instanceof Error ? failure.message : "Guest orders could not be synced.");
        setStatus("ready");
      }
      return false;
    } finally { write.current = undefined; }
  }

  return <main className="mx-auto grid w-full max-w-3xl content-start gap-6 px-5 py-9 sm:px-8 sm:py-14">
    <CustomerPageHeading ref={resultHeading} tabIndex={-1} description="Bring purchases made as a guest into your Memora account.">Sync guest orders</CustomerPageHeading>
    {status === "loading" && <p role="status" className="text-customer-muted">Checking your orders…</p>}
    {status === "signed-out" && <>
      <p className="text-customer-secondary">Sign in with the email used to place your guest orders.</p>
      <Button asChild variant="customer-primary" size="customer" className="w-fit">
        <Link href={accountSignInHref(guestOrderSyncHref(returnTo))}>Sign in to review guest orders</Link>
      </Button>
    </>}
    {status === "none" && <p role="status" className="text-customer-secondary">There are no orders waiting to sync.</p>}
    {status === "done" && <CustomerNotice tone="success">Your guest orders are now linked to your account.</CustomerNotice>}
    {error && <CustomerNotice tone="error">{error}</CustomerNotice>}
    {status === "error" && <Button type="button" variant="customer-secondary" size="customer" className="w-fit"
      onClick={() => { setStatus("loading"); setError(""); setRetry((value) => value + 1); }}>Try again</Button>}
    {review && (status === "ready" || status === "syncing") && <>
      <p className="max-w-prose text-sm leading-relaxed text-customer-secondary">Sync {review.total} order{review.total === 1 ? "" : "s"} placed as a guest using this email. Related appointments, claims and Memories will be linked to this account.</p>
      <FolioPaper><ul className="divide-y divide-customer-border/30">
        {review.orders.map((order) => <li key={order.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-3">
          <span className="grid min-w-0 gap-0.5 wrap-anywhere">
          <strong>{order.orderNo}</strong>
          <span className="text-customer-muted">{order.ringCount} ring{order.ringCount === 1 ? "" : "s"}</span></span>
          <PriceAmount formatted={orderMoney(order.totalAmount, order.currency)} variant="deposit" />
        </li>)}
      </ul></FolioPaper>
      {review.totalPages > 1 && <div className="flex flex-wrap items-center gap-2">
        {[["Previous", -1], ["Next", 1]].map(([label, delta]) => <Button key={label} variant="customer-secondary" size="customer" type="button"
          disabled={status === "syncing" || page + Number(delta) < 1 || page + Number(delta) > review.totalPages}
          onClick={() => { setStatus("loading"); setPage(page + Number(delta)); }}>{label}</Button>)}
        <span className="text-sm text-customer-muted" aria-live="polite">Page {page} of {review.totalPages}</span>
      </div>}
      <StandardConfirmation title="Link these guest orders?" description="Orders placed using this email will appear under your Memora account."
        cancelLabel="Keep reviewing" confirmLabel="Link orders" onConfirm={sync}
        failureMessage={error || "We couldn’t confirm the link. Your reviewed orders are still here."}
        trigger={<Button type="button" variant="customer-primary" size="customer" className="w-fit" disabled={status === "syncing"}>Sync these orders</Button>} />
    </>}
    {(status === "done" || status === "none") && <Button asChild variant="customer-primary" size="customer" className="w-fit"><Link href={returnTo}>Continue</Link></Button>}
  </main>;
}
