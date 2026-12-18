"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AccountField, accountPrimaryButton, accountTextButton } from "@/components/account/account-form";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { accountClient, AccountRequestError } from "@/lib/account-client";
import { accountDestination, accountFlowHref, accountSignInHref } from "@/lib/account-destination";

const accepted = "If an account can be recovered at that email address, you’ll receive a reset link.";
const invalidLink = "This reset link is unavailable. Request a new one and open the latest email.";
const requirements = "Use at least 8 characters, an uppercase letter, a number and a special character.";
const recoveryDestination = "memora:password-recovery-destination";

export function AccountPasswordRecovery({ mode, destination }: { mode: "forgot" | "reset"; destination?: string }) {
  const [savedDestination, setSavedDestination] = useState<string>();
  const [requestId, setRequestId] = useState<string | null>();
  const [pending, setPending] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const parsedLink = useRef(false);
  const title = mode === "forgot" ? "Forgot password" : "Reset password";

  useEffect(() => {
    if (mode !== "reset") return;
    function readLink() {
      if (parsedLink.current && !window.location.hash) return;
      parsedLink.current = true;
      const values = new URLSearchParams(window.location.hash.slice(1)).getAll("request");
      if (window.location.hash || window.location.search) {
        window.history.replaceState(window.history.state, "", window.location.pathname);
      }
      const id = values.length === 1 && /^[A-Za-z0-9_-]{16}$/.test(values[0]) ? values[0] : null;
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
  }, [mode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || (mode === "reset" && !requestId)) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const password = String(fields.get("password") ?? "");
    const confirmPassword = String(fields.get("confirmPassword") ?? "");
    if (mode === "reset" && password !== confirmPassword) {
      setError("Your new passwords do not match.");
      form.querySelector<HTMLInputElement>('[name="confirmPassword"]')?.focus();
      return;
    }

    busy.current = true;
    setPending(true);
    setError("");
    try {
      if (mode === "forgot") {
        await accountClient.forgotPassword(String(fields.get("email") ?? "").trim());
        try {
          if (destination) sessionStorage.setItem(recoveryDestination, JSON.stringify({ next: destination, expires: Date.now() + 30 * 60_000 }));
          else sessionStorage.removeItem(recoveryDestination);
        } catch {
          // The link on this page still retains the destination.
        }
      } else if (requestId) {
        await accountClient.resetPassword({ requestId, password, confirmPassword });
        setRequestId(null);
      }
      form.reset();
      setCompleted(true);
    } catch (cause) {
      if (cause instanceof AccountRequestError && cause.status === 410 && mode === "reset") {
        form.reset();
        setRequestId(null);
        return;
      }
      setError(cause instanceof Error ? cause.message : "Password recovery is temporarily unavailable. Please try again.");
    } finally {
      setPending(false);
      busy.current = false;
    }
  }

  return (
    <main className="min-h-svh bg-ring-background px-5 pb-14 text-ring-primary sm:px-8">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 py-6">
        <Link href="/" aria-label="Memora home"><MemoraBrandLogo variant="ocean" size="sm" decorative /></Link>
        <Link href={accountSignInHref(destination ?? savedDestination)} className={accountTextButton}>Back to sign in</Link>
      </header>
      <section aria-labelledby="recovery-title" className="mx-auto mt-8 w-full max-w-md rounded-3xl border border-ring-primary/12 bg-white/75 p-5 sm:mt-14 sm:p-8">
        <h1 id="recovery-title" className="font-serif text-4xl leading-tight sm:text-5xl">{title}</h1>
        {completed ? (
          <p role="status" className="mt-4 text-sm">{mode === "forgot" ? accepted : "Your password has been reset. Sign in with your new password."}</p>
        ) : mode === "reset" && requestId === null ? (
          <>
            <p role="status" className="mt-4 text-sm">{invalidLink}</p>
            <Link href={accountFlowHref("/forgot-password", destination ?? savedDestination)}
              className={`${accountTextButton} mt-5 inline-block`}>Request a new password reset link</Link>
          </>
        ) : mode === "reset" && requestId === undefined ? (
          <p role="status" className="mt-4 text-sm">Opening your reset link…</p>
        ) : (
          <form method="post" onSubmit={submit} aria-busy={pending} className="mt-5">
            <fieldset className="grid gap-4" disabled={pending}>
              {mode === "forgot" ? (
                <AccountField label="Email address" name="email" type="email" autoComplete="email" maxLength={254} required />
              ) : (
                <>
                  <p id="recovery-requirements" className="text-sm text-ring-primary/75">{requirements}</p>
                  <AccountField label="New password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128}
                    aria-describedby="recovery-requirements" required />
                  <AccountField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
                </>
              )}
              {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
              <button type="submit" className={accountPrimaryButton}>
                {mode === "forgot" ? (pending ? "Sending…" : "Send reset link") : (pending ? "Resetting password…" : "Reset password")}
              </button>
            </fieldset>
          </form>
        )}
      </section>
    </main>
  );
}
