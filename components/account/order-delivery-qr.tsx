"use client";

import { useOrderWritesBlocked } from "./orders/order-write-scope";

import { useEffect, useEffectEvent, useId, useRef, useState, type FormEvent } from "react";
import { HandoverSymbol } from "./orders/handover-symbol";
import { QRCodeSVG } from "qrcode.react";
import { z } from "zod";
import { accountClient } from "@/lib/account-client";
import { deliveryQrChallenge, deliveryQrView, replacedDeliveryQr } from "@/lib/delivery-qr";

const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
const failure = z.object({ error: z.string().min(1).max(250) });
type View = z.infer<typeof deliveryQrView>;
type WaitingReason = NonNullable<Extract<View, { state: "waiting" }>["reason"]>;
const waitingMessages: Record<WaitingReason, string> = {
  ORDER_NOT_READY: "The delivery QR opens when an order is ready for handover. Check your order for the next step.",
  NO_CURRENT_DELIVERY_DATE: "There is no current confirmed delivery date. Check your delivery schedule to see which dates are available.",
  AWAITING_PUBLISHED_TRIP: "Your delivery date is confirmed. The QR will appear here once Memora publishes your delivery trip.",
  RECOVERY_IN_PROGRESS: "Memora is resolving an issue with this delivery. The QR will be available after a new handover is arranged.",
  EXPIRED: "This delivery QR has expired.",
  SESSION_UNAVAILABLE: "Memora could not open the QR for this delivery session. Check again shortly.",
};
type Challenge = z.infer<typeof deliveryQrChallenge> & { sessionId: string; requestId: string };
type Command = { action: "view" } | { action: "challenge"; sessionId: string } |
  { action: "replace"; sessionId: string; challengeId: string; proof: string; requestId: string; otp: string };

export function OrderDeliveryQr({ orderId, scope, panelClass, buttonClass, pickup = false, openOnMount = false, onGuestAccessExpired }: {
  orderId: string; scope: "account" | "guest"; panelClass: string; buttonClass: string;
  pickup?: boolean; openOnMount?: boolean; onGuestAccessExpired?: () => void;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const label = pickup ? "pickup QR" : "delivery code & QR";
  const unavailable = `The ${label} is currently unavailable. Check again shortly.`;
  const id = useId();
  const active = useRef<AbortController | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [pending, setPending] = useState<Command["action"] | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);

  useEffect(() => {
    function hide() {
      if (active.current?.signal.aborted === false) active.current.abort();
      setView(null);
    }
    function onVisibility() {
      // Reading the email in another tab leaves the verification form intact.
      if (document.visibilityState === "hidden") setView(null);
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", hide);
    return () => {
      active.current?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", hide);
    };
  }, []);

  const expiresAt = view?.state === "ready" ? Date.parse(view.expiresAt) : challenge?.expiresAt;
  useEffect(() => {
    if (expiresAt === undefined) return;
    const timer = window.setTimeout(() => {
      setView(null);
      setChallenge(null);
      setFeedback({ message: `This code expired. Check the latest ${label}.` });
    }, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiresAt, label]);

  async function perform(command: Command) {
    if (active.current || (command.action !== "view" && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(command.action);
    setFeedback(null);
    setView(null);
    try {
      const send = () => fetch(`/api/${scope}/orders/delivery-qr`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, fulfillmentMode: pickup ? "PICKUP" : "DELIVERY", ...command }),
        cache: "no-store", credentials: "same-origin", redirect: "error", signal: controller.signal,
      });
      let response = await send();
      if (response.status === 401 && command.action !== "replace") {
        if (scope === "guest" && onGuestAccessExpired) { onGuestAccessExpired(); return; }
        if (scope === "account" && (await accountClient.recoverSession()).state === "signed-in") {
          controller.signal.throwIfAborted();
          response = await send();
        }
      }
      const data: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        if (response.status === 409) { setChallenge(null); setView(null); }
        setFeedback({ error: true, message: failure.safeParse(data).data?.error ?? unavailable });
      } else if (command.action === "challenge") {
        const next = deliveryQrChallenge.parse(data);
        setView(null);
        setChallenge({ ...next, sessionId: command.sessionId, requestId: crypto.randomUUID() });
      } else if (command.action === "replace") {
        replacedDeliveryQr.parse(data);
        setChallenge(null);
        setView(null);
        setFeedback({ message: `The ${label} was replaced. Open the latest code below.` });
      } else if (document.visibilityState !== "hidden") {
        const result = deliveryQrView.parse(data);
        if (!pickup && result.state === "ready" && !/^\d{6}$/.test(result.qrToken)) throw new Error(unavailable);
        setView(result);
      }
    } catch {
      if (!controller.signal.aborted) setFeedback({ error: true, message: command.action === "replace"
        ? `We could not confirm the replacement. Retry this verification or check the latest ${label}.` : unavailable });
    } finally {
      active.current = null;
      setPending(null);
    }
  }

  const openCode = useEffectEvent(() => void perform({ action: "view" }));
  useEffect(() => {
    if (!openOnMount) return;
    const timer = window.setTimeout(() => openCode(), 0);
    return () => window.clearTimeout(timer);
  }, [openOnMount, orderId, scope]);

  function replace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const otp = String(new FormData(event.currentTarget).get("deliveryVerification") ?? "").trim();
    if (challenge && /^[0-9]{6}$/.test(otp)) {
      const { sessionId, challengeId, proof, requestId } = challenge;
      event.currentTarget.reset();
      void perform({ action: "replace", sessionId, challengeId, proof, requestId, otp });
    }
  }

  if (openOnMount && !pickup && view?.state === "ready") {
    return <section className={panelClass} aria-label="Delivery QR">
      <div data-symbol><HandoverSymbol code={view.qrToken} /></div>
      <p data-digits>{view.qrToken.slice(0, 3)}<span>{view.qrToken.slice(3)}</span></p>
      <p data-instruction>Inspect your rings first. Show this QR code or share the six digits with your courier to confirm receipt.</p>
      <p data-expiry>Expires <time dateTime={view.expiresAt}>{dateTime.format(new Date(view.expiresAt))}</time> (Vietnam time)</p>
    </section>;
  }

  const replaceSession = view?.state === "ready" ? (view.canReplace ? view.sessionId : undefined) : view?.sessionId;
  return (
    <section className={panelClass} aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className={openOnMount ? "sr-only" : "text-lg font-semibold"}>{pickup ? "Store pickup QR" : "Delivery QR"}</h3>
      {view?.state === "ready" && <div className="mt-3 space-y-2 text-sm">
        {!pickup && <p className="text-3xl font-semibold tracking-widest tabular-nums">{view.qrToken}</p>}
        <QRCodeSVG value={view.qrToken} size={208} marginSize={4} title={`One-time ${label}`} className="max-w-full h-auto rounded-xl bg-white" />
        <p>{pickup ? "Share this code only with the intended recipient." : "After inspecting the package, show this QR or tell the courier the six digits. No cash payment is needed."}</p>
        <p>Expires <time dateTime={view.expiresAt}>{dateTime.format(new Date(view.expiresAt))}</time> (Vietnam time).</p>
      </div>}
      {view?.state === "waiting" && <p role="status" className="mt-2 text-sm">{view.reason ? waitingMessages[view.reason]
        : replaceSession ? `The ${label} is no longer active.` : `The ${label} is not available yet.`}</p>}
      {view?.state === "verified" && <p role="status" className="mt-2 text-sm">The recipient has already been verified for this handover.</p>}
      {view?.state === "completed" && <p role="status" className="mt-2 text-sm">Handover is complete.</p>}
      {feedback && <p role={feedback.error ? "alert" : "status"} className={`mt-2 wrap-anywhere text-sm${feedback.error ? " text-red-800" : ""}`}>{feedback.message}</p>}
      {challenge ? (
        <form className="mt-3 space-y-3" onSubmit={replace}>
          <p className="wrap-anywhere text-sm">A verification code was sent to {challenge.maskedEmail}. Entering it to replace the QR invalidates the old one.</p>
          <label className="grid max-w-xs gap-1 text-sm font-medium">
            Email verification code
            <input name="deliveryVerification" className="w-full rounded-lg border border-ring-primary/20 bg-white px-3 py-2.5"
              inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required disabled={pending !== null} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={buttonClass} disabled={pending !== null || writesBlocked}>{pending === "replace" ? "Verifying…" : "Verify and replace QR"}</button>
            <button type="button" className={buttonClass} disabled={pending !== null} onClick={() => setChallenge(null)}>Close verification</button>
          </div>
        </form>
      ) : view?.state !== "completed" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={buttonClass} disabled={pending !== null}
            onClick={() => view?.state === "ready" ? setView(null) : void perform({ action: "view" })}>
            {pending === "view" ? "Checking…" : view?.state === "ready" ? `Hide ${label}`
              : view?.state === "waiting" ? "Check again" : `Show ${label}`}
          </button>
          {pickup && replaceSession && <button type="button" className={buttonClass} disabled={pending !== null || writesBlocked}
            onClick={() => void perform({ action: "challenge", sessionId: replaceSession })}>
            {pending === "challenge" ? "Sending email…" : "Email a code to replace QR"}
          </button>}
        </div>
      )}
    </section>
  );
}
