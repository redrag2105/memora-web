"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { pickupOrderQrView } from "@/lib/pickup-order-qr";

const formatTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const errorSchema = z.object({ error: z.string().min(1).max(250) });
const unavailable = "The pickup code could not be loaded. Ask Store Staff to check your pickup.";
type CodeView = { state: "hidden" | "loading" } | { state: "error"; message: string } |
  { state: "visible"; result: z.infer<typeof pickupOrderQrView> };

export function PickupOrderQr({ orderId, buttonClass, onGuestAccessExpired }: {
  orderId: string; buttonClass: string; onGuestAccessExpired?: () => void;
}) {
  const [view, setView] = useState<CodeView>({ state: "hidden" });
  const active = useRef<AbortController | null>(null);
  const hide = useCallback(() => {
    active.current?.abort();
    active.current = null;
    setView({ state: "hidden" });
  }, []);

  useEffect(() => {
    const onVisibility = () => { if (document.hidden) hide(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", hide);
    return () => {
      active.current?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", hide);
    };
  }, [hide]);

  const expiresAt = view.state === "visible" ? view.result.expiresAt : undefined;
  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setTimeout(() => setView({ state: "error", message: "This pickup code expired. Check the current session." }),
      Math.min(2_147_483_647, Math.max(0, Date.parse(expiresAt) - Date.now())));
    return () => window.clearTimeout(timer);
  }, [expiresAt]);

  async function show() {
    if (active.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setView({ state: "loading" });
    const path = `/api/${onGuestAccessExpired ? "guest" : "account"}/orders/pickup-qr`;
    const request = () => fetch(path, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }), signal, credentials: "same-origin", cache: "no-store", redirect: "error" });
    try {
      let response = await request();
      signal.throwIfAborted();
      if (response.status === 401) {
        if (onGuestAccessExpired) { onGuestAccessExpired(); return; }
        if ((await accountClient.recoverSession()).state === "signed-in") {
          signal.throwIfAborted();
          response = await request();
        }
      }
      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (!response.ok) {
        setView({ state: "error", message: errorSchema.safeParse(payload).data?.error ?? unavailable });
        return;
      }
      const result = pickupOrderQrView.parse(payload);
      if (result.orderId !== orderId || Date.parse(result.expiresAt) <= Date.now()) throw new Error(unavailable);
      if (!document.hidden) setView({ state: "visible", result });
    } catch {
      if (!signal.aborted) setView({ state: "error", message: unavailable });
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  return (
    <div className="mt-4 min-w-0 border-t border-ring-primary/12 pt-3 text-sm">
      {view.state === "visible" ? <>
        <p>Show this code to Store Staff. Anyone with it can collect your order.</p>
        <div className="mt-3 inline-block max-w-full rounded-xl border border-ring-primary/10 bg-white">
          <QRCodeSVG value={view.result.qrToken} title="Store pickup QR" size={164} marginSize={4} className="block h-auto max-w-full" />
        </div>
        <p className="mt-2">Expires <time dateTime={view.result.expiresAt}>{formatTime.format(new Date(view.result.expiresAt))}</time> (Vietnam time).</p>
        <button type="button" className={`${buttonClass} mt-3`} onClick={hide}>Hide pickup QR</button>
      </> : <>
        {view.state === "error" && <p className="mb-2" role="alert">{view.message}</p>}
        <button type="button" className={`${buttonClass} disabled:opacity-60`} disabled={view.state === "loading"} onClick={() => void show()}>
          {view.state === "loading" ? "Checking pickup session…" : "Show pickup QR"}
        </button>
      </>}
    </div>
  );
}
