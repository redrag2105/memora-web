import type { FormEvent, Ref } from "react";
import { buttonVariants } from "@/components/ui/button";
import { customerUi } from "@/lib/ui/memora-tw";
import { actionClass } from "./order-actions";

const primaryButton = buttonVariants({ variant: "customer-primary", size: "customer", className: "w-fit rounded-full" });

export function GuestOrderVerification({ step, heading, pending, submit, reset }: {
  step: "email" | "otp"; heading: Ref<HTMLHeadingElement>; pending: boolean;
  submit: (event: FormEvent<HTMLFormElement>) => void; reset: () => void;
}) {
  return (
  <div className={customerUi.panel}>
    <h1 ref={heading} tabIndex={-1} className="font-serif text-4xl font-semibold">{step === "email" ? "Track your orders" : "Enter your verification code"}</h1>
    <p className="mt-2 text-sm">{step === "email" ? "Use the email address you used to place your guest order." : "Enter the six-digit code sent to your email."}</p>
    <form key={step} className="mt-4 grid max-w-sm gap-3" onSubmit={submit}>
      {step === "email" ? (
        <label className="grid gap-1 text-sm font-medium">
          Email address
          <input type="email" name="email" autoComplete="email" maxLength={254} required disabled={pending} className={customerUi.control} />
        </label>
      ) : (
        <label className="grid gap-1 text-sm font-medium">
          Verification code
          <input type="text" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required disabled={pending} className={customerUi.control} />
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Please wait…" : step === "email" ? "Send verification code" : "Verify email"}
        </button>
        {step === "otp" && <button type="button" disabled={pending} className={actionClass} onClick={reset}>Use a different email</button>}
      </div>
    </form>
  </div>
  );
}
