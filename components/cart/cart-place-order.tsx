"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useRouter } from "next/navigation";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import { ArrowRight, Check } from "lucide-react";
import { z } from "zod";
import { CheckoutDeliveryAddress } from "@/components/account/order-delivery-address";
import { Button, buttonVariants } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { cartOrderReceipt, checkoutEmail, checkoutPriceReview, checkoutRecipient, type CheckoutNotice, type CheckoutPriceReview } from "@/lib/catalog/cart-order";
import { formatVND } from "@/lib/formatters";
import { guestOrderSyncHref, guestOrderSyncRequired } from "@/lib/guest-order-sync";
import { cartPickerInvalidated } from "@/lib/catalog/guest-cart-concurrency";
import type { checkoutDeliveryReview } from "@/lib/delivery-address-lookup";
import { cn } from "@/lib/utils";
import { customerUi } from "@/lib/ui/memora-tw";

const errorSchema = z.object({ code: z.string().optional(), error: z.string().max(250), priceReview: checkoutPriceReview.optional() });
const verified = z.object({ ok: z.literal(true) });
const field = customerUi.control;
const secondary = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit" });
const recovery = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit px-2" });
const uncertain = "We could not confirm whether your order was placed. Retry this same order or check Orders.";
type Recipient = z.output<typeof checkoutRecipient>;
const radioChoice = "flex min-h-11 cursor-pointer items-start gap-3 rounded-sm border border-customer-border/35 px-3 py-3 text-sm leading-snug has-checked:border-ring-primary has-checked:bg-ring-accent/8";
const recipientFields = [
  { name: "recipientName", label: "Recipient name", type: "text", autoComplete: "name", maxLength: 120, message: "Enter the recipient’s full name." },
  { name: "recipientPhone", label: "Phone number", type: "tel", autoComplete: "tel", maxLength: 32, message: "Enter a phone number with 8 to 15 digits." },
  { name: "recipientEmail", label: "Email", type: "email", autoComplete: "email", maxLength: 254, message: "Enter a valid email address." },
] as const;

async function post(path: string, body: unknown) {
  const response = await fetch(path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    credentials: "same-origin", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(35_000),
  });
  const payload: unknown = await response.json().catch(() => null);
  return { response, payload, error: errorSchema.safeParse(payload).data };
}

export function CartPlaceOrder({ scope, ticket: originalTicket, preP1Notice, sharedPackage, signInHref, priceReview, updatedTotal, onPriceReview, onReviewAgain }: {
  scope: "account" | "guest"; ticket?: string;
  preP1Notice?: CheckoutNotice;
  sharedPackage?: "FINGERPRINT" | "SOUNDWAVE";
  signInHref?: string;
  priceReview?: CheckoutPriceReview;
  updatedTotal?: number;
  onPriceReview: (review: CheckoutPriceReview) => void;
  onReviewAgain: () => void;
}) {
  const router = useRouter();
  const navigate = useStorefrontNavigation();
  const guest = scope === "guest";
  const ordersHref = guest ? "/order-status?view=guest" : "/order-status";
  const ticket = originalTicket && (priceReview && "checkoutTicket" in priceReview ? priceReview.checkoutTicket : originalTicket);
  const [recipient, setRecipient] = useState({ recipientName: "", recipientPhone: "", recipientEmail: "" });
  const [touched, setTouched] = useState<Partial<Record<keyof Recipient, boolean>>>({});
  const [otp, setOtp] = useState("");
  const [codeEmail, setCodeEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [fulfillmentMode, setFulfillmentMode] = useState<"PICKUP" | "DELIVERY">();
  const [delivery, setDelivery] = useState<z.output<typeof checkoutDeliveryReview>>();
  const selectedDelivery = useRef<HTMLDivElement>(null);
  useEffect(() => { if (delivery) selectedDelivery.current?.focus({ preventScroll: true }); }, [delivery]);
  const [sourcePlanMode, setSourcePlanMode] = useState<"SHARED" | "SEPARATE">();
  const [privacyVersion, setPrivacyVersion] = useState<string>();
  const [termsVersion, setTermsVersion] = useState<string>();
  const readNotice = Boolean(preP1Notice && privacyVersion === preP1Notice.version);
  const readDepositTerms = Boolean(preP1Notice && termsVersion === preP1Notice.version);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState<{ recipient: Recipient; ticket: string }>();
  const [stale, setStale] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [needsGuestSync, setNeedsGuestSync] = useState(false);
  const [needsAccountSetup, setNeedsAccountSetup] = useState(false);
  const [placed, setPlaced] = useState<{ href: string; number: string }>();
  const busy = useRef(false);
  const success = useRef(false);
  const formId = useId();
  const [lastTicket, setLastTicket] = useState(originalTicket);
  if (originalTicket && lastTicket !== originalTicket) {
    setLastTicket(originalTicket);
    if (!retry && !signIn && !needsGuestSync && !needsAccountSetup) {
      setStale(false);
      setError("");
    }
  }
  const retryNeedsRecovery = Boolean(retry && retry.ticket !== ticket);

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
    if (!ticket || stale || retry) return;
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
    if (!ticket || stale || retryNeedsRecovery) return;
    const details = retry?.recipient ?? checkoutRecipient.safeParse(recipient).data;
    if (!details) {
      setTouched({ recipientName: true, recipientPhone: true, recipientEmail: true });
      setError("Check the highlighted recipient details.");
      const firstInvalid = recipientFields.find(({ name }) => !checkoutRecipient.shape[name].safeParse(recipient[name]).success);
      if (firstInvalid) {
        const input = event.currentTarget.elements.namedItem(firstInvalid.name);
        if (input instanceof HTMLInputElement) input.focus();
      }
      return;
    }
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
          window.dispatchEvent(new Event(cartPickerInvalidated));
          const params = new URLSearchParams({ order: order.orderId, ...(guest && { view: "guest" }) });
          const href = `/order-status?${params}`;
          setPlaced({ href, number: order.orderNo });
          if (navigate) navigate(href, { replace: true });
          else router.replace(href);
          return;
        }
        if (response.status === 409 && error?.code === "price-changed" && error.priceReview) {
          setRetry(undefined);
          onPriceReview(error.priceReview);
          if ("updateDraftIds" in error.priceReview) setStale(true);
          setError(error.error);
          return;
        }
        if (error?.code === guestOrderSyncRequired) { setStale(true); setNeedsGuestSync(true); }
        if (error?.code === "CUSTOMER_IDENTITY_REQUIRED") { setStale(true); setNeedsAccountSetup(true); }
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
        if (error?.code === "uncertain" || (response.status >= 500 && error?.code !== "account-access-unavailable") ||
            response.status === 429 || response.ok) setRetry({ recipient: details, ticket });
        setError(error?.error ?? uncertain);
      } catch {
        setRetry({ recipient: details, ticket });
        setError(uncertain);
      }
    });
  }

  const emailVerified = guest && verifiedEmail === checkoutEmail.safeParse(recipient.recipientEmail).data;
  const updates = priceReview && "updateDraftIds" in priceReview ? priceReview : undefined;
  const reviewedTotal = priceReview ? ("checkoutQuote" in priceReview ? priceReview.checkoutQuote.finalTotal : priceReview.currentTotal) : updatedTotal;
  const blocked = retryNeedsRecovery ? "Check Orders for the previous submission before trying again."
    : !ticket ? "A current checkout estimate is required to place the order."
    : stale ? needsAccountSetup ? "Account access is required to place this order." :
    updates ? "Save the updated ring estimates to continue." : "Review your order status or the selected rings before trying again."
    : guest && !emailVerified ? "Verify your email to place the order."
      : !fulfillmentMode ? "Choose how you’d like to receive the order."
        : fulfillmentMode === "DELIVERY" && !delivery ? "Choose a delivery address to continue."
          : sharedPackage && !sourcePlanMode ? "Choose how to personalize the two rings."
            : preP1Notice && (!readNotice || !readDepositTerms) ? "Confirm both acknowledgements to continue." : undefined;
  return <section aria-labelledby="checkout-details-title" className="grid min-w-0 gap-5 border-t border-customer-border/35 pt-4 sm:gap-6">
      <h2 id="checkout-details-title" className={customerUi.sectionTitle}>Order details</h2>
      {placed ? <div className="grid gap-3">
        <p role="status" className="wrap-anywhere">Order {placed.number} was placed.</p>
        <Button asChild variant="customer-primary" size="customer" className="w-fit">
          <Link href={placed.href}>View order <ArrowRight size={14} aria-hidden /></Link>
        </Button>
      </div> : <form onSubmit={placeOrder} className="grid min-w-0 gap-5" aria-busy={pending} noValidate>
          <fieldset disabled={pending || Boolean(retry)} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <legend className="mb-3 font-serif text-xl font-medium">Recipient details</legend>
            {recipientFields.map(({ name, label, message, ...input }) => {
              const invalid = touched[name] && !checkoutRecipient.shape[name].safeParse(recipient[name]).success;
              const hint = `${formId}-${name}`;
              return <label key={name} className={cn(customerUi.label, name === "recipientName" && "sm:col-span-2")}>
                {label}
                <input {...input} className={field} name={name} required value={recipient[name]} spellCheck={name !== "recipientEmail"}
                  aria-invalid={invalid || undefined} aria-describedby={invalid ? hint : undefined}
                  onBlur={() => setTouched((current) => ({ ...current, [name]: true }))}
                  onChange={(event) => {
                    setRecipient({ ...recipient, [name]: event.target.value });
                    setError("");
                    if (name === "recipientEmail") { setNotice(""); setVerifiedEmail(""); setCodeEmail(""); }
                  }} />
                {invalid && <span id={hint} className="text-xs text-customer-error">{message}</span>}
              </label>;
            })}
          </fieldset>
          <fieldset className="grid min-w-0 gap-2 sm:grid-cols-2" disabled={pending || Boolean(retry)}>
            <legend className="pb-3 font-serif text-xl font-medium">Receiving method</legend>
            {([["PICKUP", "Pick up at the store"], ["DELIVERY", "Home delivery"]] as const).map(([mode, label]) =>
              <label key={mode} className={radioChoice}>
                <input type="radio" className={customerUi.choice} name="fulfillmentMode" checked={fulfillmentMode === mode}
                  onChange={() => { setFulfillmentMode(mode); setError(""); }} />
                {label}
              </label>)}
          </fieldset>
          {fulfillmentMode && <p className="text-sm leading-relaxed text-customer-muted">{fulfillmentMode === "PICKUP"
            ? "Check Order Detail for pickup instructions once your ring is ready for collection."
            : "We’ll notify you when your ring is ready to schedule delivery. Choose an available date in Order Detail at that point."}</p>}
          {fulfillmentMode === "DELIVERY" && (delivery ?
            <div ref={selectedDelivery} tabIndex={-1} className="grid gap-2 rounded-xl border border-ring-primary/15 bg-white p-3 text-sm">
              <p className="flex items-start gap-2 font-medium wrap-anywhere"><Check className="mt-0.5 size-4 shrink-0" aria-hidden />{delivery.display}</p>
              <button type="button" disabled={pending || Boolean(retry)}
                className="w-fit cursor-pointer font-semibold underline underline-offset-4" onClick={() => setDelivery(undefined)}>Choose another address</button>
            </div> : !stale && <div onKeyDown={(event) => {
              if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
            }}>
              <CheckoutDeliveryAddress scope={guest ? "guest-cart" : "account"}
                onChoose={(address) => { setDelivery(address); setError(""); }} />
            </div>)}
          {guest && emailVerified && <CustomerNotice appearance="panel" tone="success">Email verified</CustomerNotice>}
          {sharedPackage && <fieldset disabled={pending || Boolean(retry)} className="grid gap-2">
            <legend className="pb-2 text-sm font-medium">How should we personalize the two rings?</legend>
            {(["SHARED", "SEPARATE"] as const).map((mode) => <label key={mode}
              className={radioChoice}>
              <input className={customerUi.choice} type="radio" name="sourcePlanMode" checked={sourcePlanMode === mode}
                onChange={() => setSourcePlanMode(mode)} />
              {mode === "SHARED"
                ? sharedPackage === "FINGERPRINT" ? "Use the same fingerprint for both rings" : "Use the same recording for both rings"
                : sharedPackage === "FINGERPRINT" ? "Use a different fingerprint for each ring" : "Use a different recording for each ring"}
            </label>)}
          </fieldset>}
          {preP1Notice && <fieldset disabled={pending || Boolean(retry)}
            className="grid min-w-0 gap-3 border-b border-customer-border/35 bg-ring-background-warm/50 p-3 sm:p-4">
            <legend className="font-serif text-xl wrap-anywhere">{preP1Notice.title}</legend>
            {preP1Notice.paragraphs.map((paragraph, index) =>
              <p className="wrap-anywhere text-sm leading-relaxed text-shop-body" key={index}>{paragraph}</p>)}
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
              <input className={customerUi.choice} type="checkbox" checked={readNotice}
                onChange={(event) => setPrivacyVersion(event.currentTarget.checked ? preP1Notice.version : undefined)} />
              I have read the biometric personalization notice.
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
              <input className={customerUi.choice} type="checkbox" checked={readDepositTerms}
                onChange={(event) => setTermsVersion(event.currentTarget.checked ? preP1Notice.version : undefined)} />
              I acknowledge the first-deposit terms.
            </label>
          </fieldset>}
          {guest && ticket && !emailVerified && !stale && <fieldset className="grid min-w-0 gap-2" disabled={pending || Boolean(retry)}>
            <legend className="pb-2 font-serif text-xl font-medium">Verify your email</legend>
            {codeEmail && <label className="grid max-w-52 gap-1 text-sm font-medium">Six-digit code
              <input className={cn(field, customerUi.otp)} name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp}
                onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void verifyEmail(true); } }}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))} />
            </label>}
            {!codeEmail && <p className="text-sm text-shop-muted">Verify your email to place this guest order.</p>}
            <div className="flex flex-wrap items-center gap-3">
              <button className={secondary} type="button" onClick={() => void verifyEmail(Boolean(codeEmail))}>
                {pending ? "Please wait…" : codeEmail ? "Verify email" : "Send email code"}
              </button>
              {codeEmail && <button type="button" className={recovery}
                onClick={() => void verifyEmail(false)}>Send a new code</button>}
            </div>
          </fieldset>}
          {notice && <CustomerNotice appearance="panel" tone="success">{notice}</CustomerNotice>}
          {error && <CustomerNotice appearance="panel" tone="error">{error}</CustomerNotice>}
          {needsGuestSync && <Link href={guestOrderSyncHref("/cart")} className={secondary}>Sync guest orders</Link>}
          {reviewedTotal !== undefined && <p role="status" className="text-sm font-medium">
            Updated total {formatVND(reviewedTotal)}
          </p>}
          {updates?.updateDraftIds.map((draftId, index) => <Link key={draftId} className={recovery} href={`/design/edit/${draftId}?scope=${scope}`}>
            {updates.updateDraftIds.length === 1 ? "Edit ring" : `Edit affected ring ${index + 1}`}
          </Link>)}
          {signIn && signInHref && <Link href={signInHref} className={recovery}>Sign in again</Link>}
          {(retry || stale) && <Link href={ordersHref} className={recovery}>{needsAccountSetup ? "Check account access in Orders" : "Check Orders"}</Link>}
          {stale && ticket && !retry && !updates && !needsGuestSync && !needsAccountSetup && !signIn &&
            <Button type="button" variant="customer-secondary" size="customer" className="w-fit" onClick={onReviewAgain}>Review checkout again</Button>}
          <div className="grid gap-2 border-t border-customer-border/35 pt-4">
            <Button type="submit" variant="customer-primary" size="customer-lg" className="w-full sm:w-fit sm:min-w-52"
              disabled={pending || Boolean(blocked)} pending={pending && !blocked} pendingLabel="Placing order…"
              aria-describedby={blocked ? `${formId}-requirements` : undefined}>
              {retry ? "Retry this order" : reviewedTotal !== undefined && !updates ? "Confirm new price and place order" : "Place order"}
            </Button>
            <div className="grid min-h-[3.5rem] items-start" aria-live="polite">
              {blocked && <p id={`${formId}-requirements`}
                className={cn("w-fit rounded-lg border border-ring-accent/55 bg-ring-background-warm px-3 py-2 text-sm leading-snug font-semibold text-customer-ink",
                  preP1Notice && (!readNotice || !readDepositTerms) && "border-customer-error/30 bg-customer-error/5 text-customer-error")}>
                {blocked}
              </p>}
            </div>
          </div>
        </form>}
  </section>;
}
