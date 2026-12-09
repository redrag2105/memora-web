"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { z } from "zod";
import { OrderDeliveryAddress } from "@/components/account/order-delivery-address";
import { buttonVariants } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { cartOrderReceipt, checkoutEmail, checkoutRecipient, type CheckoutNotice } from "@/lib/catalog/cart-order";
import type { checkoutDeliveryReview } from "@/lib/delivery-address-lookup";
import { cn } from "@/lib/utils";
import { customerUi } from "@/lib/ui/memora-tw";

const errorSchema = z.object({ code: z.string().optional(), error: z.string().max(250) });
const verified = z.object({ ok: z.literal(true) });
const field = customerUi.control;
const action = buttonVariants({ variant: "customer-primary", size: "customer", className: "w-fit rounded-full px-5" });
const recovery = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit px-2" });
const uncertain = "We could not confirm whether your order was placed. Retry this same order or check Orders.";
type Recipient = z.output<typeof checkoutRecipient>;

async function post(path: string, body: unknown) {
  const response = await fetch(path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    credentials: "same-origin", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(25_000),
  });
  const payload: unknown = await response.json().catch(() => null);
  return { response, payload, error: errorSchema.safeParse(payload).data };
}

export function CartPlaceOrder({ scope, ticket, preP1Notice, sharedPackage, signInHref }: {
  scope: "account" | "guest"; ticket: string;
  preP1Notice?: CheckoutNotice;
  sharedPackage?: "FINGERPRINT" | "SOUNDWAVE";
  signInHref?: string;
}) {
  const router = useRouter();
  const guest = scope === "guest";
  const ordersHref = guest ? "/order-status?view=guest" : "/order-status";
  const [recipient, setRecipient] = useState({ recipientName: "", recipientPhone: "", recipientEmail: "" });
  const [otp, setOtp] = useState("");
  const [codeEmail, setCodeEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [fulfillmentMode, setFulfillmentMode] = useState<"PICKUP" | "DELIVERY">();
  const [delivery, setDelivery] = useState<z.output<typeof checkoutDeliveryReview>>();
  const [sourcePlanMode, setSourcePlanMode] = useState<"SHARED" | "SEPARATE">();
  const [readNotice, setReadNotice] = useState(false);
  const [readDepositTerms, setReadDepositTerms] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState<Recipient>();
  const [stale, setStale] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [placed, setPlaced] = useState<{ href: string; number: string }>();
  const busy = useRef(false);
  const success = useRef(false);

  async function run(work: () => Promise<void>) {
    if (busy.current || success.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    setNotice("");
    try { await work(); } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function verifyEmail(confirming: boolean) {
    const email = checkoutEmail.safeParse(recipient.recipientEmail).data;
    if (!email) { setError("Enter a valid email address to receive a code."); return; }
    if (confirming && (codeEmail !== email || !/^\d{6}$/.test(otp))) {
      setError("Enter the six-digit code sent to this email.");
      return;
    }
    await run(async () => {
      try {
        const result = await post("/api/guest/orders/verify", confirming
          ? { action: "confirm", otp } : { action: "request", email, checkoutTicket: ticket });
        if (!result.response.ok || !verified.safeParse(result.payload).success) {
          if (result.response.status === 409) setStale(true);
          setError(result.error?.error ?? "The verification service returned an unexpected response.");
          return;
        }
        if (confirming) {
          setVerifiedEmail(email);
          setNotice("Email verified.");
        } else {
          setCodeEmail(email);
          setOtp("");
          setNotice("We sent a six-digit code to your email.");
        }
      } catch {
        setError(confirming ? "The connection was interrupted. Try verifying again."
          : "The connection was interrupted. Check your inbox before requesting another code.");
      }
    });
  }

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const details = retry ?? checkoutRecipient.safeParse(recipient).data;
    if (!details) { setError("Enter the recipient’s name, full phone number and email."); return; }
    if (guest && details.recipientEmail !== verifiedEmail) { setError("Verify the email to continue."); return; }
    if (!fulfillmentMode || (fulfillmentMode === "DELIVERY" && !delivery)) {
      setError("Choose how you want to receive the order.");
      return;
    }
    if (sharedPackage && !sourcePlanMode) { setError("Choose whether the two rings share one source."); return; }
    if (preP1Notice && (!readNotice || !readDepositTerms)) {
      setError("Acknowledge the privacy notice and first-deposit terms to continue.");
      return;
    }
    await run(async () => {
      try {
        const { response, payload, error } = await post(guest ? "/api/guest/orders/checkout" : "/api/account/cart/checkout",
          { ...details, checkoutTicket: ticket, fulfillmentMode, ...(fulfillmentMode === "DELIVERY" && { delivery }),
            ...(sharedPackage && { sourcePlanMode }),
            ...(preP1Notice && { preP1Acknowledgement: {
              noticeVersion: preP1Notice.version, privacyNoticeAcknowledged: readNotice, p1NonrefundAcknowledged: readDepositTerms,
            } }),
          });
        const order = response.status === 201 ? cartOrderReceipt.safeParse(payload).data : undefined;
        if (order) {
          success.current = true;
          const params = new URLSearchParams({ order: order.orderId, ...(guest && { view: "guest" }) });
          const href = `/order-status?${params}`;
          setPlaced({ href, number: order.orderNo });
          router.replace(href);
          return;
        }
        if (error?.code && ["cart-changed", "out-of-stock", "review-expired", "account-session", "notice-changed"].includes(error.code)) setStale(true);
        if (!guest && response.status === 401) {
          setStale(true);
          setSignIn(true);
        }
        if (error?.code === "guest-verification") setVerifiedEmail("");
        if (error?.code === "delivery-review") {
          if (retry) setStale(true);
          else setDelivery(undefined);
        }
        if (error?.code === "uncertain" || response.status >= 500 || response.status === 429 || response.ok) setRetry(details);
        setError(error?.error ?? uncertain);
      } catch {
        setRetry(details);
        setError(uncertain);
      }
    });
  }

  const emailVerified = guest && verifiedEmail === checkoutEmail.safeParse(recipient.recipientEmail).data;
  return <section aria-labelledby="checkout-details-title" className={cn(customerUi.panel, "grid gap-5 sm:p-8")}>
      <h2 id="checkout-details-title" className={customerUi.sectionTitle}>Delivery and contact details</h2>
      {placed ? <div className="grid gap-3">
        <p role="status" className="wrap-anywhere">Order {placed.number} was placed.</p>
        <Link href={placed.href} className={action}>View order <ArrowRight size={14} aria-hidden /></Link>
      </div> : <>
        <fieldset className="grid gap-2" disabled={pending || stale || Boolean(retry)}>
          <legend className="pb-2 text-sm font-medium">Receiving method</legend>
          {([["PICKUP", "Pick up at the store"], ["DELIVERY", "Home delivery"]] as const).map(([mode, label]) =>
            <label key={mode} className={customerUi.choice}>
              <input type="radio" className="size-4 shrink-0 accent-customer-ink" name="fulfillmentMode" checked={fulfillmentMode === mode}
                onChange={() => { setFulfillmentMode(mode); setError(""); }} />
              {label}
            </label>)}
        </fieldset>
        {fulfillmentMode === "DELIVERY" && (delivery ?
          <div className="grid gap-2 rounded-lg border border-ring-primary/15 bg-white p-3 text-sm">
            <p className="font-medium wrap-anywhere">{delivery.display}</p>
            <button type="button" disabled={pending || stale || Boolean(retry)}
              className="w-fit underline underline-offset-4" onClick={() => setDelivery(undefined)}>Choose another address</button>
          </div> : !stale && <OrderDeliveryAddress scope={guest ? "guest-cart" : "account"}
            panelClass="rounded-lg border border-ring-primary/15 p-3" buttonClass={action}
            description="Choose a street address within the delivery area."
            onChoose={(address) => { setDelivery(address); setError(""); }} />)}
        <form onSubmit={placeOrder} className="grid min-w-0 gap-4" aria-busy={pending}>
          <fieldset disabled={pending || stale || Boolean(retry)} className="grid min-w-0 gap-4">
            <legend className="mb-3 text-sm font-semibold">Recipient details</legend>
            <label className={customerUi.label}>Recipient name
              <input className={field} name="recipientName" autoComplete="name" maxLength={120} required value={recipient.recipientName}
                onChange={(event) => setRecipient({ ...recipient, recipientName: event.target.value })} />
            </label>
            <label className={customerUi.label}>Phone number
              <input className={field} name="recipientPhone" type="tel" autoComplete="tel" maxLength={32} required value={recipient.recipientPhone}
                onChange={(event) => setRecipient({ ...recipient, recipientPhone: event.target.value })} />
            </label>
            <label className={customerUi.label}>Email
              <input className={field} name="recipientEmail" type="email" autoComplete="email" spellCheck={false} maxLength={254} required value={recipient.recipientEmail}
                onChange={(event) => {
                  setRecipient({ ...recipient, recipientEmail: event.target.value });
                  setError(""); setNotice(""); setVerifiedEmail(""); setCodeEmail("");
                }} />
            </label>
          </fieldset>
          {guest && emailVerified && <p className="inline-flex items-center gap-2 text-sm font-medium text-ring-primary">
            <Check className="size-4" aria-hidden /> Email verified
          </p>}
          {sharedPackage && <fieldset disabled={pending || stale || Boolean(retry)} className="grid gap-2">
            <legend className="pb-2 text-sm font-medium">How should we personalize the two rings?</legend>
            {(["SHARED", "SEPARATE"] as const).map((mode) => <label key={mode}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-ring-primary/15 bg-white px-3 py-3 text-sm">
              <input className="mt-0.5 shrink-0 accent-ring-primary" type="radio" name="sourcePlanMode" checked={sourcePlanMode === mode}
                onChange={() => setSourcePlanMode(mode)} />
              {mode === "SHARED"
                ? sharedPackage === "FINGERPRINT" ? "Use the same fingerprint for both rings" : "Use the same recording for both rings"
                : sharedPackage === "FINGERPRINT" ? "Use a different fingerprint for each ring" : "Use a different recording for each ring"}
            </label>)}
          </fieldset>}
          {preP1Notice && <fieldset disabled={pending || stale || Boolean(retry)}
            className="grid min-w-0 gap-3 rounded-xl border border-ring-accent/35 bg-white/70 p-4">
            <legend className="px-1 font-serif text-xl">{preP1Notice.title}</legend>
            {preP1Notice.paragraphs.map((paragraph, index) =>
              <p className="wrap-anywhere text-sm leading-relaxed text-shop-body" key={index}>{paragraph}</p>)}
            <label className="flex cursor-pointer items-start gap-3 text-sm font-medium">
              <input className="mt-0.5 shrink-0 accent-ring-primary" type="checkbox" checked={readNotice}
                onChange={(event) => setReadNotice(event.currentTarget.checked)} />
              I have read the biometric personalization notice.
            </label>
            <label className="flex cursor-pointer items-start gap-3 text-sm font-medium">
              <input className="mt-0.5 shrink-0 accent-ring-primary" type="checkbox" checked={readDepositTerms}
                onChange={(event) => setReadDepositTerms(event.currentTarget.checked)} />
              I acknowledge the first-deposit terms.
            </label>
          </fieldset>}
          {guest && !emailVerified && !stale && <div className="grid min-w-0 gap-2 rounded-lg border border-ring-primary/15 p-3">
            {codeEmail && <label className="grid gap-1 text-sm font-medium">Six-digit code
              <input className={cn(field, customerUi.otp)} name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} disabled={pending}
                onChange={(event) => setOtp(event.target.value)} />
            </label>}
            {!codeEmail && <p className="text-sm text-shop-muted">Verify your email to place this guest order.</p>}
            <div className="flex flex-wrap items-center gap-3">
              <button className={action} type="button" disabled={pending} onClick={() => void verifyEmail(Boolean(codeEmail))}>
                {pending ? "Please wait…" : codeEmail ? "Verify email" : "Send email code"}
              </button>
              {codeEmail && <button type="button" disabled={pending} className="text-sm font-medium underline underline-offset-4"
                onClick={() => void verifyEmail(false)}>Send a new code</button>}
            </div>
          </div>}
          {notice && <CustomerNotice tone="success">{notice}</CustomerNotice>}
          {error && <CustomerNotice tone="error">{error}</CustomerNotice>}
          {signIn && signInHref && <Link href={signInHref} className={recovery}>Sign in again</Link>}
          {(retry || stale) && <Link href={ordersHref} className={recovery}>Check Orders</Link>}
          {!stale && (!guest || emailVerified) && <button type="submit" className={cn(action, "w-full")}
            disabled={pending || !fulfillmentMode || (fulfillmentMode === "DELIVERY" && !delivery) ||
              Boolean(sharedPackage && !sourcePlanMode) || Boolean(preP1Notice && (!readNotice || !readDepositTerms))}>
            {pending ? "Placing order…" : retry ? "Retry this order" : "Place order"}
          </button>}
        </form>
      </>}
  </section>;
}
