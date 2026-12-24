"use client";

import folio from "@/components/ui/folio-controls.module.css";

import { useEffect, useRef, useState } from "react";
import { Collapsible } from "radix-ui";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkoutPhone, checkoutPhoneResult, type CheckoutPhoneCommand, type CheckoutPhoneResult } from "@/lib/catalog/checkout-phone";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import styles from "./checkout.module.css";

type PhoneSession = Extract<CheckoutPhoneResult, { state: "challenge" | "verified" }>;
type PhoneRequest<Action extends CheckoutPhoneCommand["action"] = CheckoutPhoneCommand["action"]> =
  Action extends Action ? Omit<Extract<CheckoutPhoneCommand, { action: Action }>, "phone" | "checkoutTicket"> : never;

export function useCheckoutPhoneVerification(value: string, checkoutTicket?: string) {
  const phone = checkoutPhone.safeParse(value).data;
  const [lastContext, setLastContext] = useState({ phone, checkoutTicket });
  const [boundSession, setSession] = useState<{ phone: string; checkoutTicket: string; session: PhoneSession }>();
  const session = boundSession?.phone === phone && boundSession?.checkoutTicket === checkoutTicket ? boundSession?.session : undefined;
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [action, setAction] = useState<PhoneRequest["action"]>();
  const [clock, setClock] = useState(0);
  const busy = useRef(false);
  if (lastContext.phone !== phone || lastContext.checkoutTicket !== checkoutTicket) {
    setLastContext({ phone, checkoutTicket });
    setSession(undefined);
    setCode("");
    setMessage("");
  }
  const deadline = session?.expiresAt;
  const resendAt = session?.state === "challenge" ? session.resendAt : undefined;
  useEffect(() => {
    if (!deadline) return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setClock(now);
      if (now >= deadline) window.clearInterval(interval);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [deadline]);

  async function request(command: PhoneRequest) {
    if (!phone || !checkoutTicket || busy.current) return;
    busy.current = true;
    setAction(command.action);
    setMessage("");
    try {
      const response = await fetch("/api/checkout/phone-verification", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...command, phone, checkoutTicket }),
        cache: "no-store", signal: AbortSignal.timeout(12_000),
      });
      const result = checkoutPhoneResult.safeParse(await response.json()).data;
      if (result?.state === "error") {
        if (result.reset) {
          setSession(undefined);
          setCode("");
        }
        setMessage(result.message);
        return;
      }
      if (!response.ok || !result) throw new Error("Phone verification request failed");
      setClock(Date.now());
      setCode("");
      if (result.state === "challenge" || result.state === "verified") setSession({ phone, checkoutTicket, session: result });
      return result;
    } catch {
      setMessage("Phone verification is unavailable. Try again.");
    } finally {
      busy.current = false;
      setAction(undefined);
    }
  }

  const expired = Boolean(deadline && deadline <= clock);
  const verified = session?.state === "verified" && !expired;
  return {
    phone, action, code, message, verified, expired, session,
    resendIn: resendAt ? Math.max(0, Math.ceil((resendAt - clock) / 1000)) : 0,
    setInput: (value: string) => { setCode(value.replace(/\D/g, "")); setMessage(""); },
    send: () => request({ action: "send" }),
    confirm: () => {
      if (session?.state !== "challenge" || expired) return;
      if (code.length !== session.codeLength) {
        setMessage(`Enter the ${session.codeLength}-digit code.`);
        return;
      }
      void request({ action: "verify", challengeId: session.challengeId, code });
    },
    continuePreview: (name: string) => session?.state === "verified" && !expired
      ? request({ action: "continue", challengeId: session.challengeId, name }) : Promise.resolve(undefined),
    simulatePayment: () => session?.state === "verified" && !expired
      ? request({ action: "simulate", challengeId: session.challengeId }) : Promise.resolve(undefined),
    requireVerification: () => setMessage("Verify your phone number to continue."),
  };
}

type PhoneCodeControls = Pick<ReturnType<typeof useCheckoutPhoneVerification>,
  "session" | "verified" | "code" | "expired" | "message" | "setInput" | "confirm" | "action" | "resendIn" | "send">;

export function CheckoutPhoneCode({ id, phone }: { id: string; phone: PhoneCodeControls }) {
  const codeInput = useRef<HTMLInputElement>(null);
  const session = phone.session?.state === "challenge" ? phone.session : undefined;
  useEffect(() => {
    if (session) codeInput.current?.focus({ preventScroll: true });
  }, [session]);
  return <div className="grid min-w-0 gap-2">
    <p id={`${id}-hint`} role="status" className={cn("flex items-center gap-2 text-sm", phone.verified ? "font-semibold text-customer-success" : "text-customer-muted")}>
      {phone.verified ? <><Check size={16} aria-hidden /> Phone verified for preview</> : "Verify your phone number to continue. Development preview only."}
    </p>
    <Collapsible.Root open={Boolean(session)}>
      <Collapsible.Content inert={!session} className={styles.reveal}>
        <div className="grid min-w-0 gap-2 rounded-xl border border-customer-border bg-customer-surface p-3">
          <label className={customerUi.label} htmlFor={`${id}-code`}>Verification code</label>
          <div className={styles.contactControl}>
            <input ref={codeInput} id={`${id}-code`} name="phoneCode" inputMode="numeric" autoComplete="one-time-code"
              className={cn(customerUi.control, customerUi.otp, folio.field, "w-full min-w-0")} maxLength={session?.codeLength}
              value={phone.code} disabled={phone.expired}
              aria-describedby={`${id}-code-help${phone.message ? ` ${id}-error` : ""}`}
              aria-invalid={Boolean(phone.message) || undefined}
              onChange={(event) => phone.setInput(event.currentTarget.value)}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); phone.confirm(); } }} />
            <Button type="button" variant="customer-secondary" size="customer" className="min-h-11 shrink-0"
              pending={phone.action === "verify"} pendingLabel="Verifying…" disabled={phone.expired} onClick={phone.confirm}>Verify code</Button>
          </div>
          <div id={`${id}-code-help`} className="flex flex-wrap items-center justify-between gap-x-2 text-sm text-customer-muted">
            <span>{phone.expired ? "Code expired. Request a new one." : "Use the development test code."}</span>
            <button type="button" className="min-h-11 cursor-pointer font-semibold underline underline-offset-4 disabled:cursor-default disabled:no-underline"
              disabled={phone.resendIn > 0} onClick={() => void phone.send()}>
              {phone.resendIn ? `Resend in ${phone.resendIn}s` : "Resend code"}
            </button>
          </div>
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
    {phone.message && <p role="status" id={`${id}-error`} className={styles.fieldError}>{phone.message}</p>}
  </div>;
}
