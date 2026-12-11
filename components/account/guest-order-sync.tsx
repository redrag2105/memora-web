"use client";

import { useEffect, useRef, useState } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { guestOrderSyncApi, guestOrderSyncHref, guestOrderSyncPage, guestOrderSyncResult, guestOrderSyncStatus,
  type GuestOrderSyncPage } from "@/lib/guest-order-sync";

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
  if (notice) return <section aria-label="Guest orders" className="mt-7 border-l-2 border-ring-accent/65 bg-ring-background-warm px-4 py-4 sm:px-5">
    <h2 className="font-serif text-2xl leading-tight">Bring your guest orders together</h2>
    <p className="mt-1 text-sm leading-relaxed text-customer-muted">{pending.orderCount
      ? `${pending.orderCount} guest ${pending.orderCount === 1 ? "order is" : "orders are"} available to link to your account.`
      : "You have guest orders available to link to your account."}</p>
    <Button asChild variant="editorial-ivory" size="customer" className="mt-3">
      <Link href={guestOrderSyncHref(returnTo)}>Review guest orders <ArrowRight aria-hidden data-editorial-arrow /></Link>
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

  async function sync() {
    if (!review || write.current) return;
    const request = new AbortController();
    write.current = request;
    requestId.current ??= crypto.randomUUID();
    setStatus("syncing");
    setError("");
    try {
      guestOrderSyncResult.parse(await read("", request.signal, { requestId: requestId.current, review: review.review }));
      getAccountSessionChannel()?.postMessage(accountSessionChanged);
      window.dispatchEvent(new Event(accountSessionChanged));
      setStatus("done");
    } catch (failure) {
      if (!request.signal.aborted) {
        setError(failure instanceof Error ? failure.message : "Guest orders could not be synced.");
        setStatus("ready");
      }
    } finally { write.current = undefined; }
  }

  return <main className="mx-auto grid min-h-[65vh] max-w-2xl content-start gap-4 px-5 pb-16 pt-30">
    <h1 className="text-3xl font-semibold">Sync guest orders</h1>
    {status === "loading" && <p role="status">Checking your orders…</p>}
    {status === "signed-out" && <Link href={accountSignInHref(guestOrderSyncHref(returnTo))} className="underline">Sign in to review guest orders</Link>}
    {status === "none" && <p role="status">There are no orders waiting to sync.</p>}
    {status === "done" && <p role="status">Your guest orders are now linked to your account.</p>}
    {error && <p role="alert" className="wrap-anywhere">{error}</p>}
    {status === "error" && <Button type="button" className="w-fit" onClick={() => { setStatus("loading"); setError(""); setRetry((value) => value + 1); }}>Try again</Button>}
    {review && (status === "ready" || status === "syncing") && <>
      <p>Sync {review.total} order{review.total === 1 ? "" : "s"} placed as a guest using this email. Related appointments, claims and Memories will be linked to this account.</p>
      <ul className="divide-y divide-border rounded-md border border-border px-4">
        {review.orders.map((order) => <li key={order.id} className="grid gap-1 py-3">
          <strong>{order.orderNo}</strong>
          <span>{new Intl.NumberFormat("vi-VN", { style: "currency", currency: order.currency }).format(order.totalAmount)} · {order.ringCount} ring{order.ringCount === 1 ? "" : "s"}</span>
        </li>)}
      </ul>
      {review.totalPages > 1 && <div className="flex flex-wrap items-center gap-2">
        {[["Previous", -1], ["Next", 1]].map(([label, delta]) => <Button key={label} variant="outline" type="button"
          disabled={status === "syncing" || page + Number(delta) < 1 || page + Number(delta) > review.totalPages}
          onClick={() => { setStatus("loading"); setPage(page + Number(delta)); }}>{label}</Button>)}
        <span>Page {page} of {review.totalPages}</span>
      </div>}
      <Button type="button" className="w-fit" disabled={status === "syncing"} onClick={() => void sync()}>
        {status === "syncing" ? "Syncing orders…" : "Sync these orders"}
      </Button>
    </>}
    {(status === "done" || status === "none") && <Link className="w-fit font-semibold underline" href={returnTo}>Continue</Link>}
  </main>;
}
