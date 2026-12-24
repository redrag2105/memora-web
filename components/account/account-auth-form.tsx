"use client";

import type { ReactNode } from "react";
import { z } from "zod";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { accountFlowHref } from "@/lib/account-destination";
import { googleStartPath } from "@/lib/account-google";
import { accountEmailSchema, accountLoginPasswordSchema, accountRegistrationSchema, accountVerificationCodeSchema } from "@/lib/account-registration";
import {
  AuthenticationAction, AuthenticationCodeField, AuthenticationEmailField, AuthenticationField, AuthenticationPasswordField,
  authenticationQuietAction, authenticationTextAction, useAuthenticationValidation,
} from "./authentication-fields";
import { authenticationFormGap } from "./authentication-layout";
import googleMark from "./google-mark.png";

export type Mode = "login" | "register" | "verify";
export const screens = {
  login: { title: "Welcome back.", description: "Sign in to your MEMORA account.", submit: "Sign in", pending: "Signing in…" },
  register: { title: "Make it yours.", description: "Create an account to keep your designs and memories.", submit: "Create account", pending: "Creating account…" },
  verify: { title: "Verify your email.", description: "Enter the six-digit code sent to your email address.", submit: "Verify email", pending: "Verifying…" },
} as const;

const emailOnly = z.object({ email: accountEmailSchema });
const submissionSchema = z.discriminatedUnion("mode", [
  emailOnly.extend({ mode: z.literal("login"), password: accountLoginPasswordSchema }),
  accountRegistrationSchema.safeExtend({ mode: z.literal("register") }),
  emailOnly.extend({ mode: z.literal("verify"), otp: accountVerificationCodeSchema }),
]);
export type AuthSubmission = z.infer<typeof submissionSchema>;

export function AccountAuthForm({ mode, pending, openingGoogle, startGoogle, email, setEmail, fixedEmail,
  submit, resendCode, chooseMode, googleAvailable, destination, entry, feedback, resendFeedback, otpError, clearOtpError, rememberEmail }: {
  mode: Mode; pending: string | null; openingGoogle: boolean; startGoogle: () => boolean;
  email: string; setEmail: (value: string) => void; fixedEmail: boolean;
  submit: (values: AuthSubmission) => Promise<void>; resendCode: (email: string) => Promise<void>; chooseMode: (mode: Mode) => void;
  googleAvailable: boolean; destination?: string; entry?: string;
  feedback?: ReactNode; resendFeedback: boolean; otpError?: string; clearOtpError: () => void; rememberEmail: () => void;
}) {
  const { errors, validate, revalidate, validateField, validateOnBlur } = useAuthenticationValidation();
  const busy = Boolean(pending) || openingGoogle;
  const screen = screens[mode];

  return (
    <div className="grid gap-5">
      <form method="post" noValidate aria-busy={busy} onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const result = validate(event.currentTarget, submissionSchema);
        if (result.success) void submit(result.data);
      }} onChange={(event) => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement)) return;
        revalidate(event.currentTarget, submissionSchema, target.name);
        if (target.name === "otp" || target.name === "email") clearOtpError();
      }}>
        <fieldset className={authenticationFormGap} disabled={busy}>
          <input type="hidden" name="mode" value={mode} />
          {mode === "register" && <AuthenticationField label="Full name" name="fullName" placeholder="Your full name" autoComplete="name"
            maxLength={150} required error={errors.fullName} />}
          <AuthenticationEmailField autoComplete={mode === "login" ? "username" : "email"} value={email} readOnly={fixedEmail}
            onChange={(event) => setEmail(event.target.value)} error={errors.email}
            onBlur={({ currentTarget }) => { if (!fixedEmail) validateOnBlur(currentTarget, submissionSchema); }} />
          {mode === "verify" ? <AuthenticationCodeField error={errors.otp ?? otpError} /> : <AuthenticationPasswordField label="Password" name="password"
            autoComplete={mode === "register" ? "new-password" : "current-password"} placeholder={mode === "register" ? "Create a password" : "Enter your password"}
            policy={mode === "register"} error={errors.password} labelAction={mode === "login" && (
              busy ? <span className="inline-flex min-h-7 items-center text-sm font-semibold text-customer-muted">Forgot password?</span>
                : <Link href={accountFlowHref("/forgot-password", destination, entry)} className={authenticationTextAction} onClick={rememberEmail}>Forgot password?</Link>
            )} />}
          {mode === "register" && <AuthenticationPasswordField label="Confirm password" name="confirmPassword" placeholder="Re-enter your password"
            autoComplete="new-password" error={errors.confirmPassword} onBlur={({ currentTarget }) => validateOnBlur(currentTarget, submissionSchema)} />}
          {!resendFeedback && feedback}
          <AuthenticationAction type="submit" pending={pending === mode} pendingLabel={screen.pending}>{screen.submit}</AuthenticationAction>
          {mode === "verify" && <div className="grid justify-items-center gap-1 text-center">
            {resendFeedback && feedback}
            <div className="text-sm text-customer-muted">Didn’t receive the code?{" "}
              <button type="button" className={authenticationTextAction} onClick={({ currentTarget }) => {
                if (!currentTarget.form || busy) return;
                const result = validateField(currentTarget.form, emailOnly, "email", true);
                if (result.success) void resendCode(result.data.email);
              }}>{pending === "resend" ? "Sending code…" : "Resend code"}</button>
            </div>
          </div>}
        </fieldset>
      </form>
      {googleAvailable && mode !== "verify" && <div className="grid gap-3.5">
        <div className="flex items-center gap-4 text-sm text-customer-muted before:h-px before:flex-1 before:bg-customer-border/75 after:h-px after:flex-1 after:bg-customer-border/75">or continue with</div>
        <form action={accountFlowHref(googleStartPath, destination)} method="post" aria-busy={openingGoogle} onSubmit={(event) => {
          if (busy || !startGoogle()) event.preventDefault();
        }}>
          <AuthenticationAction type="submit" variant="customer-secondary" className="border-(--checkout-control-border)" disabled={Boolean(pending)} pending={openingGoogle} pendingLabel="Opening Google…">
            <span className="flex items-center gap-3">
              <span className="relative size-5 shrink-0 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element -- Clip the padding of the existing Google mark at its native size. */}
                <img src={googleMark.src} width={32} height={32} alt="" className="absolute top-1/2 left-1/2 size-8 max-w-none -translate-1/2" />
              </span>
              Continue with Google
            </span>
          </AuthenticationAction>
        </form>
      </div>}
      <div className="grid justify-items-center gap-1.5 text-center text-sm text-customer-muted">
        {mode === "login" ? <>
          <p>New to MEMORA?{" "}<button type="button" disabled={busy} className={authenticationTextAction} onClick={() => chooseMode("register")}>Create an account</button></p>
          <button type="button" disabled={busy} className={authenticationQuietAction} onClick={() => chooseMode("verify")}>Need to verify your email?</button>
        </> : <p>{mode === "register" && "Already have an account? "}
          <button type="button" disabled={busy} className={authenticationTextAction} onClick={() => chooseMode("login")}>{mode === "register" ? "Sign in" : "Back to sign in"}</button>
        </p>}
      </div>
    </div>
  );
}
