"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useRef, useState } from "react";
import { accountClient } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { accountOrderStatusHref } from "@/lib/account-orders";
import { orderProductionView, productionAuthorizationUnavailable, type OrderProductionView } from "@/lib/order-production-lock";
import { useVisibleStatusCheck } from "./use-visible-status-check";

type View = { state: "idle" | "loading" } | { state: "error"; message: string; signIn?: boolean } |
  { state: "ready"; record: OrderProductionView };
const vietnamTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

export function OrderProductionAuthorization({ orderId, scope, panelClass, buttonClass, onGuestAccessExpired, showTitle = true }: {
  orderId: string; scope: "account" | "guest"; panelClass: string; buttonClass: string;
  onGuestAccessExpired?: () => void; showTitle?: boolean;
}) {
  const [view, setView] = useState<View>({ state: "idle" });
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const record = view.state === "ready" ? view.record : undefined;
  const waiting = view.state === "idle" || view.state === "loading" ||
    (record && "status" in record && (record.status === "NO_LOCK_RECORDED" || record.blockedReason === "RETRYING"));
  useVisibleStatusCheck(`${scope}/${orderId}`, Boolean(waiting), () => load(), { interval: 8000, maximum: 30_000 });

  async function load() {
    if (active.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    if (view.state !== "ready") setView({ state: "loading" });
    const query = new URLSearchParams({ order: orderId, production: "authorization" });
    const request = () => fetch(`/api/${scope}/orders?${query}`, {
      signal, credentials: "same-origin", cache: "no-store", redirect: "error",
    });
    try {
      let response = await request();
      if (response.status === 401) {
        signal.throwIfAborted();
        if (scope === "guest") {
          setView({ state: "error", message: "Verify your email again to view production authorization." });
          onGuestAccessExpired?.();
          return;
        }
        if ((await accountClient.recoverSession()).state === "signed-in") {
          signal.throwIfAborted();
          response = await request();
        }
      }
      if (!response.ok) {
        signal.throwIfAborted();
        setView({ state: "error", message: response.status === 401 ? "Sign in to view production authorization."
          : productionAuthorizationUnavailable, signIn: response.status === 401 });
        return;
      }
      const record = orderProductionView.parse(await response.json());
      signal.throwIfAborted();
      if (record.orderId !== orderId) throw new Error(productionAuthorizationUnavailable);
      setView({ state: "ready", record });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: productionAuthorizationUnavailable });
    } finally {
      active.current = null;
    }
  }

  return (
    <section className={`${panelClass} min-w-0`}>
      {showTitle && <h3 className="text-lg font-semibold">Production authorization</h3>}
      <div className="text-sm" aria-busy={view.state === "loading"}>
        {view.state === "loading" && <p role="status" className="mt-2">Checking production authorization…</p>}
        {view.state === "error" && <p role="alert" className="mt-2 wrap-anywhere">{view.message}</p>}
        {view.state === "error" && view.signIn && <Link className={`${buttonClass} mt-3`}
          href={accountSignInHref(accountOrderStatusHref({ orderId, page: 1 }))}>Sign in</Link>}
        {view.state === "ready" && ("lockedAt" in view.record ? (
          <div className="mt-2" aria-live="polite">
            <p>Designs authorized on <time dateTime={view.record.lockedAt}>{vietnamTime.format(new Date(view.record.lockedAt))}</time> (Vietnam time)</p>
            <ul className="mt-2 divide-y divide-ring-primary/12">
              {view.record.rings.map(({ itemNo, templateName, versionNo }) => (
                <li key={itemNo} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                  <span className="min-w-0 wrap-anywhere">Ring {itemNo} · {templateName}</span>
                  <span className="font-medium">Design version {versionNo}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : <p role="status" className="mt-2 wrap-anywhere">
          {view.record.status === "NO_LOCK_RECORDED" ? "This order is still awaiting production authorization."
            : view.record.blockedCode === "STOCK_UNAVAILABLE" ? "Your confirmation is saved. The atelier is waiting for materials before production can start."
              : view.record.blockedReason === "RETRYING" ? "Your confirmation is saved. Production authorization is still being prepared."
              : "Your confirmation is saved. The atelier needs to review an issue before authorizing production."}
        </p>)}
      </div>
      {view.state === "error" && !view.signIn && <button type="button" onClick={() => void load()}
        className={`${buttonClass} mt-3`}>Try loading production authorization again</button>}
    </section>
  );
}
