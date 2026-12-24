"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CircleCheck, MailCheck } from "lucide-react";
import { z } from "zod";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { accountClient, AccountRequestError } from "@/lib/account-client";
import { accountDestination, accountFlowHref, accountSignInHref } from "@/lib/account-destination";
import { accountEmailSchema, accountNewPasswordSchema } from "@/lib/account-registration";
import {
  AuthenticationAction, AuthenticationEmailField, AuthenticationPasswordField, authenticationTextAction, useAuthenticationValidation,
} from "./authentication-fields";
import { AuthenticationLayout, AuthenticationScreen, authenticationFormGap } from "./authentication-layout";
import { passwordResetMessage, rememberPasswordReset, takeRecoveryEmail } from "./authentication-navigation";

const accepted = "If an account can be recovered at that email address, you’ll receive a reset link.";
const invalidLink = "This reset link is unavailable. Request a new one and open the latest email.";
const recoveryDestination = "memora:password-recovery-destination";
const recoveryEmailSchema = z.object({ email: accountEmailSchema });

export function AccountPasswordRecovery({ mode, destination, entry, available }: { mode: "forgot" | "reset"; destination?: string; entry?: string; available: boolean }) {
  const [savedDestination, setSavedDestination] = useState<string>();
  const [requestId, setRequestId] = useState<string | null>();
  const [pending, setPending] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const busy = useRef(false);
  const parsedLink = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  const currentRequest = useRef<string | null | undefined>(undefined);
  const schema = mode === "forgot" ? recoveryEmailSchema : accountNewPasswordSchema;
  const { errors, validate, revalidate, validateOnBlur } = useAuthenticationValidation();
  const screen = !available ? "unavailable" : completed ? "completed" : mode === "forgot" ? "forgot"
    : requestId === undefined ? "opening" : requestId === null ? "invalid" : "reset";

  useEffect(() => {
    if (mode !== "forgot") return;
    const email = takeRecoveryEmail();
    if (email) queueMicrotask(() => setEmail((current) => current || email));
  }, [mode]);

  useEffect(() => {
    if (focusHeading.current) {
      focusHeading.current = false;
      heading.current?.focus();
    }
  }, [screen]);

  useEffect(() => {
    if (!available || mode !== "reset") return;
    function readLink() {
      if (parsedLink.current && !window.location.hash) return;
      parsedLink.current = true;
      const values = new URLSearchParams(window.location.hash.slice(1)).getAll("request");
      if (window.location.hash || window.location.search) {
        window.history.replaceState(window.history.state, "", window.location.pathname);
      }
      const id = values.length === 1 && /^[A-Za-z0-9_-]{16}$/.test(values[0]) ? values[0] : null;
      currentRequest.current = id;
      queueMicrotask(() => {
        try {
          const saved = JSON.parse(sessionStorage.getItem(recoveryDestination) ?? "null");
          if (saved?.expires > Date.now()) setSavedDestination(accountDestination(saved.next));
        } catch {
          // Recovery still works if browser storage is unavailable.
        }
        setRequestId(id);
        setCompleted(false);
        setError("");
      });
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, [available, mode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || (mode === "reset" && !requestId)) return;
    const form = event.currentTarget;
    const result = mode === "forgot" ? validate(form, recoveryEmailSchema) : validate(form, accountNewPasswordSchema);
    if (!result.success) return;

    busy.current = true;
    setPending(true);
    setError("");
    try {
      if ("email" in result.data) {
        await accountClient.forgotPassword(result.data.email);
        try {
          if (destination) sessionStorage.setItem(recoveryDestination, JSON.stringify({ next: destination, expires: Date.now() + 30 * 60_000 }));
          else sessionStorage.removeItem(recoveryDestination);
        } catch {
          // The link on this page still retains the destination.
        }
      } else if (requestId) {
        await accountClient.resetPassword({ requestId, ...result.data });
        if (currentRequest.current !== requestId) return;
        setRequestId(null);
      }
      form.reset();
      focusHeading.current = true;
      setCompleted(true);
    } catch (cause) {
      if (mode === "reset" && currentRequest.current !== requestId) return;
      if (cause instanceof AccountRequestError && cause.status === 410 && mode === "reset") {
        form.reset();
        focusHeading.current = true;
        setRequestId(null);
        return;
      }
      setError(cause instanceof Error ? cause.message : "Password recovery is temporarily unavailable. Please try again.");
    } finally {
      setPending(false);
      busy.current = false;
    }
  }

  const titles = {
    unavailable: "Password recovery unavailable.", completed: mode === "forgot" ? "Check your email." : "Password reset.",
    forgot: "Forgot your password?", opening: "Opening your reset link…", invalid: "Reset link unavailable.", reset: "Set a new password.",
  };
  const target = destination ?? savedDestination;
  const SuccessIcon = mode === "forgot" ? MailCheck : CircleCheck;
  return <AuthenticationLayout destination={target} entry={entry}>
    <AuthenticationScreen key={screen} title={titles[screen]} ref={heading}
      description={screen === "forgot" ? "Enter your email and we’ll help you reset your password." : undefined}>
      {screen === "completed" && <div role="status" className="flex items-start gap-3 text-base leading-relaxed text-customer-secondary">
        <SuccessIcon size={23} className="mt-0.5 shrink-0 text-customer-success" aria-hidden />
        {mode === "forgot" ? accepted : passwordResetMessage}
      </div>}
      {screen === "unavailable" && <CustomerNotice tone="error" appearance="panel">Please try again later.</CustomerNotice>}
      {screen === "opening" && <p role="status" className="text-sm text-customer-muted">Checking your reset link…</p>}
      {screen === "invalid" && <>
        <CustomerNotice tone="error" appearance="panel">{invalidLink}</CustomerNotice>
        <AuthenticationAction asChild><Link href={accountFlowHref("/forgot-password", target, entry)}>Request a new reset link</Link></AuthenticationAction>
      </>}
      {(screen === "forgot" || screen === "reset") && <form method="post" noValidate onSubmit={submit} aria-busy={pending}
        onChange={(event) => {
          if (event.target instanceof HTMLInputElement) revalidate(event.currentTarget, schema, event.target.name);
        }}>
        <fieldset className={authenticationFormGap} disabled={pending}>
          {mode === "forgot" ? <AuthenticationEmailField value={email} onChange={(event) => setEmail(event.target.value)} error={errors.email}
            onBlur={({ currentTarget }) => validateOnBlur(currentTarget, recoveryEmailSchema)} /> : <>
            <AuthenticationPasswordField label="New password" name="password" autoComplete="new-password" policy
              placeholder="Create a new password" error={errors.password} />
            <AuthenticationPasswordField label="Confirm new password" name="confirmPassword" autoComplete="new-password"
              placeholder="Re-enter your new password" error={errors.confirmPassword}
              onBlur={({ currentTarget }) => validateOnBlur(currentTarget, accountNewPasswordSchema)} />
          </>}
          {error && <CustomerNotice tone="error" appearance="panel">{error}</CustomerNotice>}
          <AuthenticationAction type="submit" pending={pending} pendingLabel={mode === "forgot" ? "Sending reset link…" : "Resetting password…"}>
            {mode === "forgot" ? "Send reset link" : "Reset password"}
          </AuthenticationAction>
        </fieldset>
      </form>}
      {screen !== "opening" && (pending ? <span className="justify-self-center text-sm text-customer-muted">Back to sign in</span>
        : <Link href={accountSignInHref(target, entry)} className={`${authenticationTextAction} justify-self-center`}
          onClick={screen === "completed" && mode === "reset" ? rememberPasswordReset : undefined}>Back to sign in</Link>)}
    </AuthenticationScreen>
  </AuthenticationLayout>;
}
