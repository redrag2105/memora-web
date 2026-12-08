"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { z } from "zod";
import { OrderDeliveryAddress } from "@/components/account/order-delivery-address";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cartOrderReceipt, checkoutEmail, checkoutRecipient } from "@/lib/catalog/cart-order";
import type { checkoutDeliveryReview } from "@/lib/delivery-address-lookup";
import { formatVND } from "@/lib/formatters";
import { cn } from "@/lib/utils";

const errorSchema = z.object({ code: z.string().optional(), error: z.string().max(250) });
const verified = z.object({ ok: z.literal(true) });
const field = "min-h-11 w-full min-w-0 rounded-lg border border-ring-primary/20 bg-white px-3 text-base font-normal focus-visible:outline-2 focus-visible:outline-offset-2";
const action = "inline-flex min-h-11 w-fit max-w-full items-center justify-center gap-2 rounded-full bg-ring-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ring-secondary active:bg-ring-primary disabled:cursor-not-allowed disabled:opacity-60";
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

export function CartPlaceOrder({ scope, ticket, total, buttonClass, disabled }: {
  scope: "account" | "guest"; ticket: string; total: number; buttonClass: string; disabled?: boolean;
}) {
  const router = useRouter();
  const guest = scope === "guest";
  const ordersHref = guest ? "/order-status?view=guest" : "/order-status";
  const [open, setOpen] = useState(false);
  const [recipient, setRecipient] = useState({ recipientName: "", recipientPhone: "", recipientEmail: "" });
  const [otp, setOtp] = useState("");
  const [codeEmail, setCodeEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [fulfillmentMode, setFulfillmentMode] = useState<"PICKUP" | "DELIVERY">();
  const [delivery, setDelivery] = useState<z.output<typeof checkoutDeliveryReview>>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState<Recipient>();
  const [stale, setStale] = useState(false);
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
          setError(result.error?.error ?? "Email verification is temporarily unavailable.");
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
        setError("Email verification is temporarily unavailable. Try again.");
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
    await run(async () => {
      try {
        const { response, payload, error } = await post(guest ? "/api/guest/orders/checkout" : "/api/account/cart/checkout",
          { ...details, checkoutTicket: ticket, fulfillmentMode, ...(fulfillmentMode === "DELIVERY" && { delivery }) });
        const order = response.status === 201 ? cartOrderReceipt.safeParse(payload).data : undefined;
        if (order) {
          success.current = true;
          const params = new URLSearchParams({ order: order.orderId, ...(guest && { view: "guest" }) });
          const href = `/order-status?${params}`;
          setPlaced({ href, number: order.orderNo });
          router.replace(href);
          return;
        }
        if (error?.code === "cart-changed" || error?.code === "review-expired" || error?.code === "account-session") setStale(true);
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
  return <Dialog open={open} onOpenChange={(next) => { if (!busy.current) setOpen(next); }}>
    <DialogTrigger asChild>
      <button type="button" className={buttonClass} disabled={disabled || stale}>
        Continue to checkout <ArrowRight size={14} aria-hidden />
      </button>
    </DialogTrigger>
    <DialogContent showCloseButton={!pending}
      className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto border-ring-primary/15 bg-[#faf7f1] text-ring-primary sm:max-w-md sm:p-7">
      <DialogHeader className="pr-8">
        <DialogTitle className="font-serif text-3xl">Checkout</DialogTitle>
        <DialogDescription className="text-sm leading-relaxed text-shop-muted">
          Reviewed total {formatVND(total)}. If we can confirm the final price now, you can pay the 30% deposit from Orders.
        </DialogDescription>
      </DialogHeader>
      {placed ? <div className="grid gap-3">
        <p role="status" className="wrap-anywhere">Order {placed.number} was placed.</p>
        <Link href={placed.href} className={action}>View order <ArrowRight size={14} aria-hidden /></Link>
      </div> : <>
        <fieldset className="grid gap-2" disabled={pending || stale || Boolean(retry)}>
          <legend className="pb-2 text-sm font-medium">Receiving method</legend>
          {([["PICKUP", "Pick up at the store"], ["DELIVERY", "Home delivery"]] as const).map(([mode, label]) =>
            <label key={mode} className="flex min-h-11 items-center gap-3 rounded-lg border border-ring-primary/15 bg-white px-3 text-sm">
              <input type="radio" name="fulfillmentMode" checked={fulfillmentMode === mode}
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
          <fieldset disabled={pending || stale || Boolean(retry)} className="grid min-w-0 gap-3">
            <label className="grid gap-1 text-sm font-medium">Recipient name
              <input className={field} autoComplete="name" maxLength={120} required value={recipient.recipientName}
                onChange={(event) => setRecipient({ ...recipient, recipientName: event.target.value })} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Phone number
              <input className={field} type="tel" autoComplete="tel" maxLength={32} required value={recipient.recipientPhone}
                onChange={(event) => setRecipient({ ...recipient, recipientPhone: event.target.value })} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Email
              <input className={field} type="email" autoComplete="email" maxLength={254} required value={recipient.recipientEmail}
                onChange={(event) => {
                  setRecipient({ ...recipient, recipientEmail: event.target.value });
                  setError(""); setNotice(""); setVerifiedEmail(""); setCodeEmail("");
                }} />
            </label>
          </fieldset>
          {guest && !emailVerified && !stale && <div className="grid min-w-0 gap-2 rounded-lg border border-ring-primary/15 p-3">
            {codeEmail && <label className="grid gap-1 text-sm font-medium">Six-digit code
              <input className={field} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} disabled={pending}
                onChange={(event) => setOtp(event.target.value)} />
            </label>}
            <div className="flex flex-wrap items-center gap-3">
              <button className={action} type="button" disabled={pending} onClick={() => void verifyEmail(Boolean(codeEmail))}>
                {pending ? "Please wait…" : codeEmail ? "Verify email" : "Send email code"}
              </button>
              {codeEmail && <button type="button" disabled={pending} className="text-sm font-medium underline underline-offset-4"
                onClick={() => void verifyEmail(false)}>Send a new code</button>}
            </div>
          </div>}
          {notice && <p role="status" className="text-sm">{notice}</p>}
          {error && <p role="alert" className="text-sm text-red-800 wrap-anywhere">{error}</p>}
          {(retry || stale) && <Link href={ordersHref} className="w-fit text-sm font-semibold underline underline-offset-4">Check Orders</Link>}
          {!stale && (!guest || emailVerified) && <button type="submit" className={cn(action, "w-full")}
            disabled={pending || !fulfillmentMode || (fulfillmentMode === "DELIVERY" && !delivery)}>
            {pending ? "Placing order…" : retry ? "Retry this order" : "Place order"}
          </button>}
        </form>
      </>}
    </DialogContent>
  </Dialog>;
}
