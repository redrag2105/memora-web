"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Collapsible } from "radix-ui";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useRouter } from "next/navigation";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import { ArrowRight, Check, CircleAlert, MapPin, Phone, Store, Truck } from "lucide-react";
import { z } from "zod";
import { CheckoutDeliveryAddress } from "@/components/account/order-delivery-address";
import { Button, buttonVariants } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { cartCheckoutCommand, cartOrderReceipt, checkoutEmail, checkoutPriceReview, checkoutRecipient, type CheckoutNotice, type CheckoutPriceReview } from "@/lib/catalog/cart-order";
import { formatVND } from "@/lib/formatters";
import { guestOrderSyncHref, guestOrderSyncRequired } from "@/lib/guest-order-sync";
import { cartPickerInvalidated } from "@/lib/catalog/guest-cart-concurrency";
import { checkoutDeliveryExpiresAt, type checkoutDeliveryReview } from "@/lib/delivery-address-lookup";
import type { PickupStore } from "@/lib/catalog/checkout-phone";
import { cn } from "@/lib/utils";
import { customerUi } from "@/lib/ui/memora-tw";
import { clearCheckoutDetails, hasUnresolvedPlacement, markUnresolvedPlacement, readCheckoutDetails, rememberCheckoutDetails, subscribeToPlacement } from "./checkout-details-draft";
import { CheckoutPhoneCode, useCheckoutPhoneVerification } from "./checkout-phone-verification";
import styles from "./checkout.module.css";

const errorSchema = z.object({ code: z.string().optional(), error: z.string().max(250), priceReview: checkoutPriceReview.optional() });
const verified = z.object({ ok: z.literal(true) });
const challengeResult = verified.extend({ expiresAt: z.int().positive(), resendAt: z.int().positive() });
const field = cn(customerUi.control, styles.field);
const secondary = buttonVariants({ variant: "customer-secondary", size: "customer", className: cn(styles.field, "w-fit") });
const recovery = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit px-2" });
const uncertain = "We could not confirm whether your order was placed. Retry this same order or check Orders.";
type Recipient = z.output<typeof checkoutRecipient>;
type OrderCommand = z.output<typeof cartCheckoutCommand>;
type Verification = { kind: "verified"; email: string } | {
  kind: "challenge"; email: string; code: string; expiresAt: number; resendAt: number; rejected?: boolean;
};
type FieldErrors = Partial<Record<keyof Recipient | "verification" | "code" | "receiving" | "delivery", string>>;
type Operation = "request" | "confirm" | "place";
const radioChoice = "flex min-h-11 cursor-pointer items-start gap-3 rounded-sm border border-customer-border/35 px-3 py-3 text-sm leading-snug has-checked:border-ring-primary has-checked:bg-ring-accent/8";
const recipientFields = [
  { name: "recipientName", label: "Full name", type: "text", autoComplete: "name", maxLength: 120, message: "Enter your full name." },
  { name: "recipientPhone", label: "Phone number", type: "tel", autoComplete: "tel", maxLength: 32, message: "Enter a valid phone number with 8 to 15 digits." },
  { name: "recipientEmail", label: "Email address", type: "email", autoComplete: "email", maxLength: 254, message: "Enter a valid email address." },
] as const;
const previewRecipientFields = [recipientFields[0], recipientFields[2], recipientFields[1]] as const;
const receivingChoices = [
  ["PICKUP", "Store pickup", "Collect your ring when it’s ready.", Store],
  ["DELIVERY", "Home delivery", "Have your ring delivered to a verified address.", Truck],
] as const;

function focusField(element: Element | null | undefined) {
  if (!(element instanceof HTMLElement)) return;
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "center", behavior: "instant" });
}

function FieldError({ id, children }: { id: string; children: string }) {
  return <p id={id} role="status" className={styles.fieldError}><CircleAlert size={14} aria-hidden />{children}</p>;
}

async function post(path: string, body: unknown) {
  const response = await fetch(path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    credentials: "same-origin", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(35_000),
  });
  const payload: unknown = await response.json().catch(() => null);
  return { response, payload, error: errorSchema.safeParse(payload).data };
}

export function CartPlaceOrder({ scope, draftKey, ticket: originalTicket, preP1Notice, sharedPackage, signInHref, priceReview, updatedTotal, onPriceReview, onReviewAgain, onOrderLock, pickupStore, onPreviewDeposit }: {
  scope: "account" | "guest"; draftKey: string; ticket?: string;
  preP1Notice?: CheckoutNotice;
  sharedPackage?: "FINGERPRINT" | "SOUNDWAVE";
  signInHref?: string;
  priceReview?: CheckoutPriceReview;
  updatedTotal?: number;
  onPriceReview: (review: CheckoutPriceReview) => void;
  onReviewAgain: () => void;
  onOrderLock: (locked: boolean) => void;
  pickupStore: PickupStore;
  onPreviewDeposit?: () => void;
}) {
  const router = useRouter();
  const navigate = useStorefrontNavigation();
  const guest = scope === "guest";
  const ordersHref = guest ? "/order-status?view=guest" : "/order-status";
  const ticket = originalTicket && (priceReview && "checkoutTicket" in priceReview ? priceReview.checkoutTicket : originalTicket);
  const contactFields = onPreviewDeposit ? previewRecipientFields : recipientFields;
  const [restored] = useState(() => readCheckoutDetails(draftKey));
  const [recipient, setRecipient] = useState(restored?.recipient ?? { recipientName: "", recipientPhone: "", recipientEmail: "" });
  const [touched, setTouched] = useState<Partial<Record<keyof Recipient, boolean>>>({});
  const [verification, setVerification] = useState<Verification>();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [clock, setClock] = useState(0);
  const [fulfillmentMode, setFulfillmentMode] = useState(restored?.fulfillmentMode);
  const [delivery, setDelivery] = useState<z.output<typeof checkoutDeliveryReview> | undefined>(restored?.delivery);
  useEffect(() => {
    if (!success.current) rememberCheckoutDetails(draftKey, { recipient, fulfillmentMode, delivery });
  }, [draftKey, recipient, fulfillmentMode, delivery]);
  const selectedDelivery = useRef<HTMLDivElement>(null);
  const focusAddress = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const currentMode = useRef(fulfillmentMode);
  useEffect(() => {
    if (focusAddress.current) {
      focusAddress.current = false;
      (delivery ? selectedDelivery.current : form.current?.querySelector<HTMLElement>("[name='checkoutAddress']"))?.focus({ preventScroll: true });
    }
  }, [delivery]);
  const [sourcePlanMode, setSourcePlanMode] = useState<"SHARED" | "SEPARATE">();
  const [privacyVersion, setPrivacyVersion] = useState<string>();
  const [termsVersion, setTermsVersion] = useState<string>();
  const readNotice = Boolean(preP1Notice && privacyVersion === preP1Notice.version);
  const readDepositTerms = Boolean(preP1Notice && termsVersion === preP1Notice.version);
  const [operation, setOperation] = useState<Operation>();
  const pending = Boolean(operation);
  const phonePreview = useCheckoutPhoneVerification(recipient.recipientPhone, onPreviewDeposit ? ticket : undefined);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState<OrderCommand>();
  const [stale, setStale] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [guestSessionEnded, setGuestSessionEnded] = useState(false);
  const [needsGuestSync, setNeedsGuestSync] = useState(false);
  const [needsAccountSetup, setNeedsAccountSetup] = useState(false);
  const [placed, setPlaced] = useState<{ href: string; number: string }>();
  const busy = useRef(false);
  const success = useRef(false);
  const formId = useId();
  const unresolvedPlacement = useSyncExternalStore(subscribeToPlacement, () => hasUnresolvedPlacement(draftKey), () => false);
  const recoveryOnly = unresolvedPlacement && !retry && operation !== "place";
  const [lastTicket, setLastTicket] = useState(originalTicket);
  if (originalTicket && lastTicket !== originalTicket) {
    setLastTicket(originalTicket);
    if (!retry && !signIn && !needsGuestSync && !needsAccountSetup) {
      setStale(false);
      setError("");
      setFieldErrors((current) => ({ ...current, verification: undefined, code: undefined }));
    }
  }
  const retryNeedsRecovery = Boolean(retry && retry.checkoutTicket !== ticket);
  const locked = operation === "place" || Boolean(retry) || unresolvedPlacement;
  useEffect(() => { onOrderLock(locked); }, [locked, onOrderLock]);
  const normalizedEmail = checkoutEmail.safeParse(recipient.recipientEmail).data;
  const emailVerified = guest && verification?.kind === "verified" && verification.email === normalizedEmail;
  const challenge = verification?.kind === "challenge" && verification.email === normalizedEmail ? verification : undefined;
  const resendIn = challenge ? Math.max(0, Math.ceil((challenge.resendAt - clock) / 1000)) : 0;
  const expired = Boolean(challenge && challenge.expiresAt <= clock);
  const codeDeadline = challenge?.expiresAt;
  const codeOpen = Boolean(challenge);
  const verificationStatus = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (emailVerified) verificationStatus.current?.focus({ preventScroll: true });
    else if (codeOpen) form.current?.querySelector<HTMLInputElement>("[name='otp']")?.focus({ preventScroll: true });
  }, [codeOpen, emailVerified]);
  const proofExpiresAt = delivery ? checkoutDeliveryExpiresAt(delivery) : undefined;
  useEffect(() => {
    if (!codeDeadline) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setClock(now);
      if (now >= codeDeadline) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [codeDeadline]);
  useEffect(() => {
    if (!proofExpiresAt || locked) return;
    const timer = window.setTimeout(() => {
      setDelivery(undefined);
      setFieldErrors((current) => ({ ...current, delivery: "The address review expired. Select your address again." }));
    }, Math.max(0, proofExpiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [locked, proofExpiresAt]);

  async function run(action: Operation, work: () => Promise<void>) {
    if (busy.current || success.current) return;
    busy.current = true;
    setOperation(action);
    if (action === "place") onOrderLock(true);
    setError("");
    try { await work(); } finally {
      busy.current = false;
      setOperation(undefined);
    }
  }

  async function verifyEmail(confirming: boolean) {
    if (!ticket || stale || locked || busy.current) return;
    if (!normalizedEmail) {
      setTouched((current) => ({ ...current, recipientEmail: true }));
      focusField(form.current?.querySelector("[name='recipientEmail']"));
      return;
    }
    if (confirming && (!challenge || challenge.rejected || challenge.expiresAt <= Date.now() || !/^\d{6}$/.test(challenge.code))) {
      setClock(Date.now());
      setFieldErrors((current) => ({ ...current, code: "Enter the six-digit code sent to your email." }));
      return;
    }
    if (!confirming && challenge && Date.now() < challenge.resendAt) return;
    await run(confirming ? "confirm" : "request", async () => {
      setFieldErrors((current) => ({ ...current, verification: undefined, code: undefined }));
      try {
        const result = await post("/api/guest/orders/verify", confirming && challenge
          ? { action: "confirm", otp: challenge.code } : { action: "request", email: normalizedEmail, checkoutTicket: ticket });
        const issued = !confirming ? challengeResult.safeParse(result.payload).data : undefined;
        if (!result.response.ok || (confirming ? !verified.safeParse(result.payload).success : !issued)) {
          if (result.response.status === 409 || result.error?.code === "guest-session") {
            setStale(true);
            setVerification(undefined);
          }
          if (result.error?.code === "guest-session") setGuestSessionEnded(true);
          if (confirming && challenge && (result.error?.code === "challenge-expired" || result.response.status === 429)) {
            setVerification({ ...challenge, code: "", rejected: true });
          }
          setFieldErrors((current) => ({ ...current, [confirming ? "code" : "verification"]:
            result.error?.error ?? "Verification is unavailable. Try again." }));
          return;
        }
        if (confirming) {
          setVerification({ kind: "verified", email: normalizedEmail });
        } else if (issued) {
          setClock(Date.now());
          setVerification({ kind: "challenge", email: normalizedEmail, code: "", expiresAt: issued.expiresAt, resendAt: issued.resendAt });
        }
      } catch {
        setFieldErrors((current) => ({ ...current, [confirming ? "code" : "verification"]: confirming
          ? "The connection was interrupted. Try verifying again."
          : "The connection was interrupted. Check your inbox before requesting another code." }));
      }
    });
  }

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ticket || stale || retryNeedsRecovery || recoveryOnly || busy.current || success.current || phonePreview.action) return;
    const checkoutForm = event.currentTarget;
    const details = checkoutRecipient.safeParse(recipient).data;
    if (!retry) {
      setTouched({ recipientName: true, recipientPhone: true, recipientEmail: true });
      const addressExpired = delivery && checkoutDeliveryExpiresAt(delivery) <= Date.now();
      const errors = {
        verification: guest && !onPreviewDeposit && normalizedEmail && !emailVerified ? "Verify your email to continue." : undefined,
        receiving: !fulfillmentMode ? "Choose how you would like to receive your ring." : undefined,
        delivery: fulfillmentMode === "DELIVERY" && (!delivery || addressExpired) ? addressExpired
          ? "The address review expired. Select your address again."
          : fieldErrors.delivery ?? "Select an address within the supported delivery area." : undefined,
      };
      setFieldErrors((current) => ({ ...current, ...errors }));
      if (addressExpired) {
        focusAddress.current = Boolean(details && !errors.verification);
        setDelivery(undefined);
      }
      if (!details) {
        const firstInvalid = contactFields.find(({ name }) => !checkoutRecipient.shape[name].safeParse(recipient[name]).success);
        if (firstInvalid) focusField(checkoutForm.querySelector(`[name='${firstInvalid.name}']`));
        return;
      }
      if (onPreviewDeposit && !phonePreview.verified) {
        phonePreview.requireVerification();
        focusField(checkoutForm.querySelector(phonePreview.session?.state === "challenge" ? "[name='phoneCode']" : "[name='recipientPhone']"));
        return;
      }
      if (errors.verification || errors.receiving || errors.delivery) {
        focusField(checkoutForm.querySelector(errors.verification ? (challenge && !expired && !challenge.rejected
          ? "[name='otp']" : "[name='recipientEmail']") : errors.receiving ? "[name='fulfillmentMode']" : "[name='checkoutAddress']"));
        return;
      }
    }
    if (!guest && sharedPackage && !sourcePlanMode) {
      setError("Choose whether the two rings share one source.");
      focusField(checkoutForm.querySelector("[name='sourcePlanMode']"));
      return;
    }
    if (!guest && preP1Notice && (!readNotice || !readDepositTerms)) {
      setError("Acknowledge the privacy notice and first-deposit terms to continue.");
      focusField(checkoutForm.querySelector("input[type='checkbox']:not(:checked)"));
      return;
    }
    const command = retry ?? cartCheckoutCommand.safeParse({
      ...details, checkoutTicket: ticket, fulfillmentMode, ...(fulfillmentMode === "DELIVERY" && { delivery }),
      ...(!guest && sharedPackage && { sourcePlanMode }),
      ...(!guest && preP1Notice && { preP1Acknowledgement: {
        noticeVersion: preP1Notice.version, privacyNoticeAcknowledged: readNotice, p1NonrefundAcknowledged: readDepositTerms,
      } }),
    }).data;
    if (!command) {
      setError("Review the current ring estimate and try again.");
      return;
    }
    if (onPreviewDeposit) {
      if (await phonePreview.continuePreview(command.recipientName)) onPreviewDeposit();
      return;
    }
    await run("place", async () => {
      markUnresolvedPlacement(draftKey, true);
      try {
        const { response, payload, error } = await post(guest ? "/api/guest/orders/checkout" : "/api/account/cart/checkout", command);
        const order = response.status === 201 ? cartOrderReceipt.safeParse(payload).data : undefined;
        if (order) {
          success.current = true;
          markUnresolvedPlacement(draftKey, false);
          clearCheckoutDetails(draftKey);
          window.dispatchEvent(new Event(cartPickerInvalidated));
          const params = new URLSearchParams({ order: order.orderId, ...(guest && { view: "guest" }) });
          const href = guest && order.status === "AWAITING_P1"
            ? `/checkout?${new URLSearchParams({ deposit: order.orderId })}` : `/order-status?${params}`;
          setPlaced({ href, number: order.orderNo });
          if (navigate) navigate(href, { replace: true });
          else router.replace(href);
          return;
        }
        const outcomeUnknown = error?.code === "uncertain" || (response.status >= 500 && error?.code !== "account-access-unavailable") ||
          response.status === 429 || response.ok || !error;
        if (outcomeUnknown) {
          setRetry(command);
          setError(error?.error ?? uncertain);
          return;
        }
        if (retry) {
          // A rejected replay does not establish the outcome of the original write.
          setStale(true);
          setError("Check Orders for the previous submission. This checkout cannot safely place it again.");
          return;
        }
        markUnresolvedPlacement(draftKey, false);
        if (response.status === 409 && error.code === "price-changed" && error.priceReview) {
          onPriceReview(error.priceReview);
          if ("updateDraftIds" in error.priceReview) setStale(true);
          setError(error.error);
          return;
        }
        if (error?.code === guestOrderSyncRequired) { setStale(true); setNeedsGuestSync(true); }
        if (error?.code === "CUSTOMER_IDENTITY_REQUIRED") { setStale(true); setNeedsAccountSetup(true); }
        if (error.code === "guest-session") { setStale(true); setGuestSessionEnded(true); setVerification(undefined); }
        if (error?.code && ["cart-changed", "out-of-stock", "review-expired", "account-session", "notice-changed"].includes(error.code)) setStale(true);
        if (!guest && response.status === 401) {
          setStale(true);
          setSignIn(true);
        }
        if (error.code === "guest-verification") {
          setVerification(undefined);
          setFieldErrors((current) => ({ ...current, verification: error.error }));
          return;
        }
        if (error.code === "delivery-review") {
          setDelivery(undefined);
          setFieldErrors((current) => ({ ...current, delivery: error.error }));
          return;
        }
        setError(error.error);
      } catch {
        setRetry(command);
        setError(uncertain);
      }
    });
  }

  const updates = priceReview && "updateDraftIds" in priceReview ? priceReview : undefined;
  const reviewedTotal = priceReview ? ("checkoutQuote" in priceReview ? priceReview.checkoutQuote.finalTotal : priceReview.currentTotal) : updatedTotal;
  const blocked = retryNeedsRecovery || recoveryOnly ? "Check Orders for the previous submission before trying again."
    : !ticket ? "A current checkout estimate is required to place the order."
    : stale ? needsAccountSetup ? "Account access is required to place this order." :
    updates ? "Save the updated ring estimates to continue." : "Review your order status or the selected rings before trying again." : undefined;
  const formDisabled = pending || Boolean(phonePreview.action) || Boolean(retry) || recoveryOnly;
  return <section aria-label="Checkout details" className="grid min-w-0 gap-5">
      {placed ? <div className="grid gap-3">
        <p role="status" className="wrap-anywhere">Order {placed.number} was placed.</p>
        <Button asChild variant="customer-primary" size="customer" className="w-fit">
          <Link href={placed.href}>View order <ArrowRight size={14} aria-hidden /></Link>
        </Button>
      </div> : <form ref={form} onSubmit={placeOrder} className="grid min-w-0 gap-6" aria-busy={pending} noValidate>
          <section aria-labelledby={`${formId}-contact`} className={styles.formSection}>
            <h2 id={`${formId}-contact`} className={styles.sectionTitle}>Contact details</h2>
            <fieldset aria-labelledby={`${formId}-contact`} disabled={formDisabled} className="grid min-w-0 gap-4 sm:grid-cols-2">
            {contactFields.map(({ name, label, message, ...input }) => {
              const invalid = touched[name] && !checkoutRecipient.shape[name].safeParse(recipient[name]).success;
              const hint = `${formId}-${name}`;
              const emailField = name === "recipientEmail";
              const phoneField = name === "recipientPhone";
              const emailError = emailField && !invalid ? fieldErrors.verification : undefined;
              return <div key={name} className={cn("grid min-w-0 content-start gap-1.5",
                (onPreviewDeposit ? phoneField : emailField) && "sm:col-span-2")}>
                <label htmlFor={`${hint}-input`} className={customerUi.label}>{label}</label>
                <div className="flex min-w-0 items-start gap-2">
                  <input {...input} id={`${hint}-input`} className={cn(field, "w-full min-w-0")} name={name} required
                    value={recipient[name]} spellCheck={name === "recipientName"}
                    aria-invalid={invalid || undefined} aria-describedby={invalid || emailError ? hint : onPreviewDeposit && phoneField ? `${formId}-phone-hint` : undefined}
                    onBlur={() => setTouched((current) => ({ ...current, [name]: true }))}
                    onChange={(event) => {
                      const value = event.currentTarget.value;
                      setRecipient((current) => ({ ...current, [name]: value }));
                      if (!stale) setError("");
                      if (emailField && checkoutEmail.safeParse(value).data !== normalizedEmail) {
                        setVerification(undefined);
                        setFieldErrors((current) => ({ ...current, verification: undefined, code: undefined }));
                      }
                    }} />
                  {onPreviewDeposit && phoneField && !phonePreview.verified && phonePreview.session?.state !== "challenge" &&
                    <Button type="button" variant="customer-secondary" size="customer" className="min-h-11 shrink-0"
                      disabled={!ticket || stale} pending={phonePreview.action === "send"} pendingLabel="Sending…"
                      onClick={() => {
                        if (!phonePreview.phone) {
                          setTouched((current) => ({ ...current, recipientPhone: true }));
                          focusField(form.current?.querySelector("[name='recipientPhone']"));
                          return;
                        }
                        void phonePreview.send();
                      }}>Send code</Button>}
                  {!onPreviewDeposit && emailField && guest && ticket && !stale && !emailVerified && !challenge && <Button type="button"
                    variant="customer-secondary" size="customer" className="min-h-11 shrink-0"
                    pending={operation === "request"} pendingLabel="Sending…" onClick={() => void verifyEmail(false)}>Send code</Button>}
                </div>
                {invalid ? <FieldError id={hint}>{name === "recipientName" && /\p{Cc}/u.test(recipient[name])
                  ? "Remove control characters from your name." : message}</FieldError> : emailError && <FieldError id={hint}>{emailError}</FieldError>}
                {!onPreviewDeposit && emailField && guest && <p tabIndex={emailVerified ? -1 : undefined} ref={verificationStatus} role="status"
                  className={emailVerified ? "flex w-fit items-center gap-2 text-sm font-semibold text-customer-success" : "sr-only"}>
                  {emailVerified && <><Check size={16} aria-hidden />Email verified</>}
                </p>}
              </div>;
            })}
            {onPreviewDeposit && <CheckoutPhoneCode id={`${formId}-phone`} phone={phonePreview} />}
            {!onPreviewDeposit && guest && <Collapsible.Root open={codeOpen} className="contents">
              <Collapsible.Content inert={!codeOpen} className={cn(styles.reveal, "sm:col-span-2")}>
                <div className="grid min-w-0 gap-2 rounded-xl bg-customer-surface px-3.5 py-3">
                  <p role="status" className="text-sm text-customer-secondary">We sent a six-digit code to your email.</p>
                  <label htmlFor={`${formId}-otp`} className={customerUi.label}>Six-digit code</label>
                  <div className="flex min-w-0 items-start gap-2">
                    <input id={`${formId}-otp`} className={cn(field, customerUi.otp, "w-full min-w-0 max-w-44")}
                      name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={challenge?.code ?? ""}
                      disabled={!challenge || expired || challenge.rejected || stale}
                      aria-invalid={Boolean(fieldErrors.code) || undefined} aria-describedby={`${formId}-code-status`}
                      onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void verifyEmail(true); } }}
                      onBlur={() => {
                        if (challenge && challenge.code.length > 0 && challenge.code.length < 6) {
                          setFieldErrors((current) => ({ ...current, code: "Enter the full six-digit code." }));
                        }
                      }}
                      onPaste={(event) => {
                        const code = event.clipboardData.getData("text").replace(/\D/g, "");
                        if (challenge && code.length === 6) {
                          event.preventDefault();
                          setVerification({ ...challenge, code });
                          setFieldErrors((current) => ({ ...current, code: undefined }));
                        }
                      }}
                      onChange={(event) => {
                        if (!challenge) return;
                        setVerification({ ...challenge, code: event.currentTarget.value.replace(/\D/g, "") });
                        setFieldErrors((current) => ({ ...current, code: undefined }));
                      }} />
                    <Button variant="customer-secondary" size="customer" type="button" className="min-h-11 shrink-0"
                      disabled={!challenge || expired || challenge.rejected || stale} pending={operation === "confirm"} pendingLabel="Verifying…"
                      onClick={() => void verifyEmail(true)}>Verify email</Button>
                  </div>
                  <div id={`${formId}-code-status`}>
                    {expired ? <FieldError id={`${formId}-code-error`}>This code expired. Send a new code to continue.</FieldError>
                      : fieldErrors.code && <FieldError id={`${formId}-code-error`}>{fieldErrors.code}</FieldError>}
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <button type="button" className={cn(recovery, "min-h-11")} disabled={resendIn > 0 || stale}
                      onClick={() => void verifyEmail(false)}>{operation === "request" ? "Sending…" : "Resend code"}</button>
                    {resendIn > 0 && <span role="timer" className="text-xs tabular-nums text-customer-muted">Available in {resendIn}s</span>}
                  </div>
                </div>
              </Collapsible.Content>
            </Collapsible.Root>}
            </fieldset>
          </section>
          <section aria-labelledby={`${formId}-receiving`} className={styles.formSection}>
            <h2 id={`${formId}-receiving`} className={styles.sectionTitle}>Receiving method</h2>
            <fieldset aria-labelledby={`${formId}-receiving`} aria-describedby={fieldErrors.receiving ? `${formId}-receiving-error` : undefined}
              className="grid min-w-0 gap-2 sm:grid-cols-2" disabled={formDisabled}>
            {receivingChoices.map(([mode, label, description, Icon]) =>
              <label key={mode} className={styles.receivingChoice}>
                <input type="radio" className={customerUi.choice} name="fulfillmentMode" value={mode} checked={fulfillmentMode === mode}
                  aria-labelledby={`${formId}-${mode}-label`} aria-describedby={`${formId}-${mode}-description${fieldErrors.receiving ? ` ${formId}-receiving-error` : ""}`}
                  onChange={() => {
                    currentMode.current = mode;
                    setFulfillmentMode(mode);
                    setFieldErrors((current) => ({ ...current, receiving: undefined }));
                  }} />
                <Icon size={17} className="shrink-0 text-customer-muted" aria-hidden />
                <span className="grid gap-1">
                  <span id={`${formId}-${mode}-label`} className="text-sm font-semibold">{label}</span>
                  <span id={`${formId}-${mode}-description`} className="text-xs leading-snug text-customer-muted">{description}</span>
                </span>
              </label>)}
          </fieldset>
          {fieldErrors.receiving && <FieldError id={`${formId}-receiving-error`}>{fieldErrors.receiving}</FieldError>}
          <Collapsible.Root open={fulfillmentMode === "PICKUP"}>
            <Collapsible.Content inert={fulfillmentMode !== "PICKUP"} className={styles.reveal}>
              <div className="grid gap-2 pt-3 text-sm">
                {(pickupStore.address || pickupStore.phone) && <div className="grid gap-2 rounded-xl border border-customer-border bg-customer-elevated px-3.5 py-3">
                  {pickupStore.address && <p className="flex items-start gap-2 wrap-anywhere">
                    <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{pickupStore.address}</span>
                  </p>}
                  {pickupStore.phone && <a href={`tel:${pickupStore.phone.replace(/[^+\d]/g, "")}`}
                    className="flex min-h-11 w-fit items-center gap-2 font-medium underline underline-offset-4">
                    <Phone className="size-4 shrink-0" aria-hidden /><span className="sr-only">Call the store at </span>{pickupStore.phone}
                  </a>}
                </div>}
                <p className="leading-relaxed text-customer-muted">
                  {!pickupStore.address && !pickupStore.phone && "Store contact details are currently unavailable. "}
                  Book pickup in Order Detail after your ring is ready.
                </p>
              </div>
            </Collapsible.Content>
          </Collapsible.Root>
          <Collapsible.Root open={fulfillmentMode === "DELIVERY"}>
            <Collapsible.Content inert={fulfillmentMode !== "DELIVERY"} className={styles.reveal}>
              <div className="grid gap-3 pt-3">
                <p className="text-sm leading-relaxed text-customer-muted">Delivery dates open after your invitation email. The earliest eligible day is two calendar days later, subject to the delivery schedule.</p>
                {delivery ? <div ref={selectedDelivery} tabIndex={-1} className="flex flex-wrap items-center justify-between gap-x-3 rounded-xl border border-ring-primary/15 bg-white px-3 text-sm">
                  <p role="status" className="flex min-w-0 items-start gap-2 py-2 font-medium wrap-anywhere">
                    <Check className="mt-0.5 size-4 shrink-0 text-customer-success" aria-hidden />{delivery.display}
                  </p>
                  <button type="button" disabled={formDisabled} aria-label="Change delivery address" className={cn(recovery, "min-h-11")}
                    onClick={() => { focusAddress.current = true; setDelivery(undefined); }}>Change</button>
                </div> : <fieldset aria-label="Delivery address" disabled={formDisabled || stale} className="min-w-0"
                  onKeyDown={(event) => { if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault(); }}>
                  <CheckoutDeliveryAddress scope={guest ? "guest-cart" : "account"} active={fulfillmentMode === "DELIVERY"}
                    error={fieldErrors.delivery}
                    onSearchChange={() => setFieldErrors((current) => ({ ...current, delivery: undefined }))}
                    onChoose={(address) => {
                      if (currentMode.current !== "DELIVERY") return;
                      focusAddress.current = true;
                      setDelivery(address);
                      setFieldErrors((current) => ({ ...current, delivery: undefined }));
                    }} />
                </fieldset>}
              </div>
            </Collapsible.Content>
          </Collapsible.Root>
          </section>
          {!guest && sharedPackage && <fieldset disabled={formDisabled} className="grid gap-2">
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
          {!guest && preP1Notice && <fieldset disabled={formDisabled}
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
          {error && <CustomerNotice appearance="panel" tone="error">{error}</CustomerNotice>}
          {needsGuestSync && <Link href={guestOrderSyncHref("/cart")} className={secondary}>Sync guest orders</Link>}
          {reviewedTotal !== undefined && <p role="status" className="text-sm font-medium">
            Updated total {formatVND(reviewedTotal)}
          </p>}
          {updates?.updateDraftIds.map((draftId, index) => <Link key={draftId} className={recovery} href={`/design/edit/${draftId}?scope=${scope}`}>
            {updates.updateDraftIds.length === 1 ? "Edit ring" : `Edit affected ring ${index + 1}`}
          </Link>)}
          {signIn && signInHref && <Link href={signInHref} className={recovery}>Sign in again</Link>}
          {(retry || stale || recoveryOnly) && <Link href={ordersHref} className={recovery}>{needsAccountSetup ? "Check account access in Orders" : "Check Orders"}</Link>}
          {stale && ticket && !retry && !recoveryOnly && !guestSessionEnded && !updates && !needsGuestSync && !needsAccountSetup && !signIn &&
            <Button type="button" variant="customer-secondary" size="customer" className="w-fit" onClick={onReviewAgain}>Review checkout again</Button>}
          <div className={cn(styles.formSection, "grid gap-2")}>
            <Button type="submit" variant="customer-primary" size="customer-lg" className={cn(styles.placeOrder, "w-full")}
              disabled={pending || Boolean(phonePreview.action) || Boolean(blocked)} pending={operation === "place" || phonePreview.action === "continue"}
              pendingLabel={onPreviewDeposit ? "Opening preview…" : "Placing order…"}
              aria-describedby={`${formId}-requirements`}>
              {onPreviewDeposit ? "Place order" : retry ? "Retry this order" : reviewedTotal !== undefined && !updates ? "Confirm new price and place order"
                : guest ? "Place order & continue to deposit" : "Place order"}
            </Button>
            <div aria-live="polite">
              <p id={`${formId}-requirements`} className="text-sm leading-snug text-customer-muted">
                {blocked ?? (onPreviewDeposit ? "Preview only. No order or payment will be created." : guest ? "You’ll review and pay your deposit in the next step." : "")}
              </p>
            </div>
          </div>
        </form>}
  </section>;
}
