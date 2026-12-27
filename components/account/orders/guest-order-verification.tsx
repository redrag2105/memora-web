import { ArrowRight, ArrowUpRight, Mail, KeyRound } from "lucide-react";
import type { FormEvent, Ref } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { OrderAccessHeading, OrderAccessScene } from "./order-access";
import s from "./order-access.module.css";

export function GuestOrdersNavigation() {
  return <nav aria-label="Orders access" className="flex justify-end pb-2">
    <Button variant="customer-tertiary" size="customer" className="px-0" asChild>
      <StorefrontLink href="/orders" prefetch={false}>View account orders <ArrowUpRight size={15} aria-hidden /></StorefrontLink>
    </Button>
  </nav>;
}

export function GuestOrderVerificationLoading() {
  return <OrderAccessScene>
    <div className={s.form} data-loading-region aria-busy="true">
      <p role="status" className="sr-only">Checking guest order access…</p>
      <Skeleton className="h-20 w-4/5 rounded-xl" />
      <Skeleton className="h-5 w-3/4 rounded-full" />
      <Skeleton className="h-14 w-full rounded-full" />
      <Skeleton className="h-14 w-56 max-w-full rounded-full" />
    </div>
  </OrderAccessScene>;
}

export function GuestOrderVerification({ step, heading, pending, pendingMessage, error, submit, reset, check, accountHref }: {
  step: "email" | "otp"; heading: Ref<HTMLHeadingElement>; pending: boolean; accountHref: string;
  pendingMessage?: string; error?: string; submit: (event: FormEvent<HTMLFormElement>) => void; reset: () => void; check: () => void;
}) {
  const email = step === "email";
  return <OrderAccessScene>
    <OrderAccessHeading heading={heading} description={email
      ? "Enter the email you used at checkout. We’ll send you a six-digit code."
      : "Enter the six-digit code we sent to your checkout email."}>
      {email ? <>Track your <em>orders</em></> : <>Enter your <em>verification code</em></>}
    </OrderAccessHeading>
    <form key={step} className={s.form} onSubmit={submit} aria-busy={pending}>
      <label className={s.field}>
        {email ? "Email address" : "Verification code"}
        <span>
          {email ? <Mail size={20} aria-hidden /> : <KeyRound size={20} aria-hidden />}
          <Input name={step} required disabled={pending} aria-describedby={error ? "verification-error" : undefined}
            {...(email ? { type: "email", autoComplete: "email", autoCapitalize: "none", maxLength: 254, placeholder: "you@example.com" }
              : { type: "text", autoComplete: "one-time-code", inputMode: "numeric", pattern: "[0-9]{6}", maxLength: 6, placeholder: "000000" })} />
        </span>
      </label>
      {error && <div className={s.error}>
        <p id="verification-error" role="alert">{error}</p>
        <button type="button" disabled={pending} onClick={check}>Check verification status</button>
      </div>}
      <div className={s.actions}>
        <button type="submit" className={s.primary} disabled={pending}>
          {pending ? pendingMessage : email ? "Send verification code" : "Verify email"}
          <span><ArrowRight size={19} aria-hidden /></span>
        </button>
        {!email && <button type="button" disabled={pending} onClick={reset} className={s.secondary}>Use a different email</button>}
      </div>
      <span className="sr-only" role="status">{pending ? pendingMessage : ""}</span>
    </form>
    <StorefrontLink href={accountHref} prefetch={false} className={s.account}>
      View account orders <ArrowUpRight size={16} aria-hidden />
    </StorefrontLink>
  </OrderAccessScene>;
}
