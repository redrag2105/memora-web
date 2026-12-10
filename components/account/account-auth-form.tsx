import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import Image from "next/image";
import { useId, type FormEvent, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { AccountField as Field, accountTextButton as textButton } from "./account-form";
import { googleStartPath } from "@/lib/account-google";
import { registrationPasswordHint } from "@/lib/account-registration";
import { accountFlowHref } from "@/lib/account-destination";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import googleMark from "./google-mark.png";

export type Mode = "login" | "register" | "verify";
export const screens: Record<Mode, { title: string; submit: string; pending: string }> = {
  login: { title: "Sign in", submit: "Sign in", pending: "Signing in…" },
  register: { title: "Create an account", submit: "Create account", pending: "Creating account…" },
  verify: { title: "Verify your email", submit: "Verify email", pending: "Verifying…" },
};

export function AccountAuthForm({ mode, pending, hasFeedback, openingGoogle, setOpeningGoogle, email, emailInput, setEmail,
  submit, resendCode, chooseMode, googleAvailable, destination, feedbackId, invalidField, clearFieldError }: {
  mode: Mode; pending: string | null; hasFeedback: boolean; openingGoogle: boolean; setOpeningGoogle: (opening: boolean) => void;
  email: string; emailInput: Ref<HTMLInputElement>; setEmail: (value: string) => void;
  submit: (event: FormEvent<HTMLFormElement>) => void; resendCode: () => Promise<void>; chooseMode: (mode: Mode) => void;
  googleAvailable: boolean; destination?: string;
  feedbackId: string; invalidField?: string; clearFieldError: () => void;
}) {
  const passwordHintId = useId();
  function fieldError(name: string, hint?: string) {
    const invalid = invalidField === name;
    return { "aria-invalid": invalid || undefined, "aria-describedby": invalid ? [feedbackId, hint].filter(Boolean).join(" ") : hint };
  }

  return (
  <>
    {mode === "verify" && !hasFeedback && <p className="mt-3 text-sm">Enter the six-digit verification code from your email.</p>}
    <form key={mode} method="post" noValidate={mode === "register"} onSubmit={submit} aria-busy={Boolean(pending)} className="mt-6"
      onChange={({ target }) => {
        if (invalidField && target instanceof HTMLInputElement &&
            (target.name === invalidField || (invalidField === "confirmPassword" && target.name === "password"))) clearFieldError();
      }}>
      <fieldset className="grid min-w-0 gap-4" disabled={Boolean(pending) || openingGoogle}>
        {mode === "register" && <Field label="Full name" name="fullName" autoComplete="name" maxLength={150} required {...fieldError("fullName")} />}
        <Field
          label="Email address"
          ref={emailInput}
          name="email"
          type="email"
          autoComplete={mode === "verify" ? "email" : "username"}
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          {...fieldError("email")}
        />
        {mode === "verify" ? (
          <Field label="Verification code" name="otp" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required />
        ) : (
          <Field label="Password" name="password" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={8} maxLength={128} required
            {...fieldError("password", mode === "register" ? passwordHintId : undefined)} />
        )}
        {mode === "register" && (
          <>
            <p id={passwordHintId} className="-mt-2 text-sm text-customer-muted">{registrationPasswordHint}</p>
            <Field label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required
              {...fieldError("confirmPassword")} />
          </>
        )}
        <Button type="submit" variant="customer-primary" size="customer" pending={pending === mode} pendingLabel={screens[mode].pending}>
          {screens[mode].submit}
        </Button>
        {mode === "verify" && (
          <button type="button" className={textButton} onClick={() => void resendCode()}>
            {pending === "resend" ? "Sending code…" : "Send another code"}
          </button>
        )}
      </fieldset>
    </form>
    {googleAvailable && mode !== "verify" && (
      <form action={accountFlowHref(googleStartPath, destination)} method="post" className="mt-4" aria-busy={openingGoogle}
        onSubmit={(event) => {
          if (openingGoogle || pending) { event.preventDefault(); return; }
          setOpeningGoogle(true);
        }}>
        <Button type="submit" variant="customer-secondary" size="customer" disabled={Boolean(pending)}
          pending={openingGoogle} pendingLabel="Opening Google…" className="w-full">
          <Image src={googleMark} width={18} height={18} alt="" unoptimized />
          Continue with Google
        </Button>
      </form>
    )}
    <div className={cn(customerUi.actionArea, "mt-6 gap-y-1 border-t border-customer-border/25 pt-4")}>
      {mode === "login" ? (
        <>
          <Link href={accountFlowHref("/forgot-password", destination)} className={textButton}>Forgot password?</Link>
          <button type="button" disabled={Boolean(pending) || openingGoogle} className={textButton} onClick={() => chooseMode("register")}>Create an account</button>
          <button type="button" disabled={Boolean(pending) || openingGoogle} className={textButton} onClick={() => chooseMode("verify")}>Enter a verification code</button>
        </>
      ) : (
        <button type="button" disabled={Boolean(pending) || openingGoogle} className={textButton} onClick={() => chooseMode("login")}>Back to sign in</button>
      )}
    </div>
  </>
  );
}
