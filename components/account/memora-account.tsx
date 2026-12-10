"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AccountField as Field, accountPrimaryButton as primaryButton, accountTextButton as textButton } from "@/components/account/account-form";
import { buttonVariants } from "@/components/ui/button";
import { CustomerLoading, CustomerNotice } from "@/components/ui/customer-feedback";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { accountClient, accountSessionChanged, getAccountSessionChannel, type SettledAccountSession } from "@/lib/account-client";
import { accountRegistrationSchema } from "@/lib/account-registration";
import { GuestOrderSyncLink } from "./guest-order-sync";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { AccountAuthForm, screens, type Mode } from "./account-auth-form";


type Action = Mode | "resend" | "logout" | "profile" | "phone" | "password" | "disconnect-google" | "logout-all";
type Feedback = { kind: "error"; message: string; field?: string } | { kind: "status"; message: string };

const destructiveButton = buttonVariants({ variant: "customer-destructive", size: "customer" });
const secondaryButton = buttonVariants({ variant: "customer-secondary", size: "customer" });

function codeNotice(expiresInSeconds?: number) {
  if (!expiresInSeconds) return "Check your email for a six-digit verification code.";
  const expiresIn = expiresInSeconds >= 60 ? Math.ceil(expiresInSeconds / 60) : expiresInSeconds;
  const unit = expiresInSeconds >= 60 ? "minute" : "second";
  return `Check your email for a six-digit code. It expires in ${expiresIn} ${unit}${expiresIn === 1 ? "" : "s"}.`;
}

export function MemoraAccount({ consultationEnabled, googleAvailable, destination }: {
  consultationEnabled: boolean; googleAvailable: boolean; destination?: string;
}) {
  const [session, setSession] = useState<SettledAccountSession | null>(null);
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [checking, setChecking] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [pending, setPending] = useState<Action | null>(null);
  const [openingGoogle, setOpeningGoogle] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const feedbackId = useId();
  const invalidField = mode === "register" && feedback?.kind === "error" ? feedback.field : undefined;
  const heading = useRef<HTMLHeadingElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const requests = useRef({ revision: 0, mutating: false, receivedChange: false });
  const focusHeading = useRef(false);

  const checkSession = useCallback(async () => {
    const ongoing = requests.current;
    if (ongoing.mutating) return;
    const revision = ++ongoing.revision;
    setChecking(true);
    try {
      const current = await accountClient.session();
      if (ongoing.revision !== revision) return;
      setSession(current);
      setSessionError("");
    } catch (error) {
      if (ongoing.revision !== revision) return;
      setSessionError(error instanceof Error ? error.message : "Could not check your session.");
    } finally {
      if (ongoing.revision === revision) setChecking(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const ongoing = requests.current;
    const refresh = () => { if (active) void checkSession(); };
    const channel = getAccountSessionChannel();
    const receive = ({ data }: MessageEvent<unknown>) => {
      if (data !== accountSessionChanged) return;
      if (ongoing.mutating) {
        ongoing.receivedChange = true;
        return;
      }
      setSession(null);
      setFeedback(null);
      refresh();
    };
    channel?.addEventListener("message", receive);
    queueMicrotask(refresh);
    window.addEventListener("focus", refresh);
    const restorePage = (event: PageTransitionEvent) => { if (event.persisted) setOpeningGoogle(false); };
    window.addEventListener("pageshow", restorePage);
    return () => {
      active = false;
      ongoing.revision++;
      channel?.removeEventListener("message", receive);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", restorePage);
    };
  }, [checkSession]);

  const signedIn = session?.state === "signed-in" ? session.account : null;
  useEffect(() => {
    if (signedIn && destination) window.location.replace(destination);
  }, [signedIn, destination]);
  const title = !session ? "Memora account" : signedIn ? "Your Memora account" : screens[mode].title;

  useEffect(() => {
    if (focusHeading.current) {
      focusHeading.current = false;
      heading.current?.focus();
    }
  }, [title]);

  function chooseMode(nextMode: Mode) {
    focusHeading.current = true;
    setMode(nextMode);
    setFeedback(null);
  }

  async function perform(action: Action, work: () => Promise<void>) {
    const ongoing = requests.current;
    if (ongoing.mutating) return;
    ongoing.mutating = true;
    ongoing.revision++;
    setChecking(false);
    setFeedback(null);
    setSessionError("");
    setPending(action);
    try {
      await work();
    } catch (error) {
      setFeedback({ kind: "error", message: error instanceof Error ? error.message : "Please try again." });
    } finally {
      ongoing.mutating = false;
      setPending(null);
      if (ongoing.receivedChange) {
        ongoing.receivedChange = false;
        setSession(null);
        setFeedback(null);
        void checkSession();
      }
    }
  }

  function acceptSession(next: SettledAccountSession, status: string) {
    focusHeading.current = next.state !== session?.state || mode !== "login";
    setSession(next);
    setMode("login");
    setFeedback({ kind: "status", message: status });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const contactEmail = String(fields.get("email") ?? "").trim();
    if (mode === "verify") {
      const otp = String(fields.get("otp") ?? "");
      await perform(mode, async () => {
        acceptSession(await accountClient.confirm({ email: contactEmail, otp }), "Your email is verified.");
      });
      return;
    }
    const password = String(fields.get("password") ?? "");
    if (mode === "login") {
      await perform(mode, async () => {
        acceptSession(await accountClient.login({ email: contactEmail, password }), "You're signed in.");
      });
      return;
    }
    const registration = accountRegistrationSchema.safeParse({
      email: contactEmail, fullName: String(fields.get("fullName") ?? ""), password,
      confirmPassword: String(fields.get("confirmPassword") ?? ""),
    });
    if (!registration.success) {
      const { path, message } = registration.error.issues[0];
      const field = String(path[0] ?? "");
      setFeedback({ kind: "error", message, field });
      const input = form.elements.namedItem(field);
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }
    await perform(mode, async () => {
      const result = await accountClient.register(registration.data);
      chooseMode("verify");
      setEmail(contactEmail);
      setFeedback({ kind: "status", message: codeNotice(result.expiresInSeconds) });
    });
  }

  async function resendCode() {
    if (!emailInput.current?.reportValidity()) return;
    await perform("resend", async () => {
      const result = await accountClient.resend({ email: email.trim() });
      if (result.alreadyVerified) chooseMode("login");
      setFeedback({ kind: "status", message: result.alreadyVerified
        ? "This email is already verified. Sign in with your password."
        : codeNotice(result.expiresInSeconds) });
    });
  }

  async function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signedIn) return;
    const fullName = String(new FormData(event.currentTarget).get("fullName") ?? "").trim();
    if (!fullName) {
      setFeedback({ kind: "error", message: "Enter your full name." });
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    await perform("profile", async () => {
      const updated = await accountClient.updateProfile({ accountId: signedIn.id, fullName });
      acceptSession(updated, updated.state === "signed-in" ? "Your name has been updated." : "Your session expired. Sign in again.");
    });
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signedIn) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const currentPassword = String(fields.get("currentPassword") ?? "");
    const password = String(fields.get("password") ?? "");
    const confirmPassword = String(fields.get("confirmPassword") ?? "");
    if (password !== confirmPassword) {
      setFeedback({ kind: "error", message: "Your new passwords do not match." });
      form.querySelector<HTMLInputElement>('[name="confirmPassword"]')?.focus();
      return;
    }
    await perform("password", async () => {
      const updated = await accountClient.changePassword({ accountId: signedIn.id, currentPassword, password, confirmPassword });
      form.reset();
      setEmail(signedIn.email);
      acceptSession(updated, updated.state === "signed-out" && updated.completed
        ? "Your password has been changed. Sign in with your new password."
        : "Your session expired. Sign in again.");
    });
  }

  async function updatePhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signedIn) return;
    const phone = String(new FormData(event.currentTarget).get("phone") ?? "").trim() || null;
    await perform("phone", async () => {
      const updated = await accountClient.updateProfile({ accountId: signedIn.id, phone });
      acceptSession(updated, updated.state === "signed-in"
        ? (phone ? "Your phone number has been saved." : "Your phone number has been removed.")
        : "Your session expired. Sign in again.");
    });
  }

  async function logoutAll() {
    if (!signedIn) return;
    await perform("logout-all", async () => {
      const updated = await accountClient.logoutAll(signedIn.id);
      acceptSession(updated, updated.state === "signed-out" && updated.completed
        ? "Your Memora sessions have been revoked."
        : "Your session expired. Sign in again.");
    });
  }

  async function disconnectGoogle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signedIn?.authProvider !== "HYBRID") return;
    const form = event.currentTarget;
    const currentPassword = String(new FormData(form).get("currentPassword") ?? "");
    await perform("disconnect-google", async () => {
      form.reset();
      const updated = await accountClient.disconnectGoogle({ accountId: signedIn.id, currentPassword });
      acceptSession(updated, updated.state === "signed-in"
        ? "Google sign-in was disconnected. Your Memora password still works."
        : "Your session expired. Sign in again.");
      if (updated.state === "signed-in") heading.current?.focus();
    });
  }

  return (
    <main className={cn(customerUi.page, "px-4 pb-16 sm:px-8")}>
      <section
        aria-labelledby="memora-account-title"
        className={cn(customerUi.panel, "mx-auto mt-8 w-full max-w-md sm:mt-14 sm:p-8")}
      >
        <CustomerPageHeading id="memora-account-title" ref={heading} tabIndex={-1} className="text-[clamp(2.5rem,5vw,3.5rem)]">
          {title}
        </CustomerPageHeading>

        {feedback && <CustomerNotice id={feedbackId} tone={feedback.kind === "error" ? "error" : "neutral"} className="mt-3">{feedback.message}</CustomerNotice>}
        {sessionError && !checking && <CustomerNotice tone="error" className="mt-3">{sessionError}</CustomerNotice>}

        {!session ? (
          checking ? <div className="mt-5"><CustomerLoading>Checking your session…</CustomerLoading></div> : (
            <button type="button" className={`${primaryButton} mt-5`} onClick={() => void checkSession()}>Try again</button>
          )
        ) : signedIn ? (
          <>
            <dl className="mt-5 text-sm">
              <div>
                <dt className="font-semibold">Email address</dt>
                <dd className="mt-1 break-words">{signedIn.email}</dd>
                {signedIn.emailVerifiedAt && <dd className="mt-1 text-ring-primary/75">Email verified</dd>}
              </div>
            </dl>
            <form key={signedIn.id} method="post" className="mt-5" onSubmit={updateProfile} aria-busy={pending === "profile"}>
              <fieldset className="grid min-w-0 gap-3" disabled={Boolean(pending)}>
                <Field key={signedIn.fullName} label="Full name" name="fullName" autoComplete="name" maxLength={150} defaultValue={signedIn.fullName} required />
                <button type="submit" className={`${secondaryButton} justify-self-start`}>
                  {pending === "profile" ? "Saving…" : "Save name"}
                </button>
              </fieldset>
            </form>
            <form key={`${signedIn.id}:phone`} method="post" className="mt-5" onSubmit={updatePhone} aria-busy={pending === "phone"}>
              <fieldset className="grid min-w-0 gap-3" disabled={Boolean(pending)}>
                <Field key={signedIn.phone ?? "empty"} label="Phone number (optional)" name="phone" type="tel" autoComplete="tel" maxLength={30}
                  defaultValue={signedIn.phone} aria-describedby="account-phone-help" />
                <p id="account-phone-help" className="text-sm text-ring-primary/75">Use a Vietnamese phone number. Leave it blank to remove it.</p>
                <button type="submit" className={`${secondaryButton} justify-self-start`}>
                  {pending === "phone" ? "Saving…" : "Save phone"}
                </button>
              </fieldset>
            </form>
            <div className="mt-6 grid gap-2 border-t border-customer-border/25 pt-4">
              <GuestOrderSyncLink />
              <Link href="/order-status" className={textButton}>Orders</Link>
              <Link href="/account/claims" className={textButton}>Claims</Link>
              <Link href="/account/memory" className={textButton}>My Memories</Link>
              <Link href="/privacy/requests" className={textButton}>Privacy requests</Link>
              {consultationEnabled && <Link href="/consultation?view=account" prefetch={false} className={textButton}>Consultation</Link>}
              <details>
                <summary className={customerUi.disclosure}>Change password</summary>
                <form key={signedIn.id} method="post" className="mt-3" onSubmit={changePassword} aria-busy={pending === "password"}>
                  <fieldset className="grid gap-3" disabled={Boolean(pending)}>
                    <input type="hidden" name="username" autoComplete="username" value={signedIn.email} />
                    <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" minLength={8} maxLength={128} required />
                    <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
                    <Field label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
                    <button type="submit" className={`${secondaryButton} justify-self-start`}>
                      {pending === "password" ? "Changing password…" : "Save new password"}
                    </button>
                  </fieldset>
                </form>
              </details>
              {signedIn.authProvider === "HYBRID" && (
                <details>
                  <summary className={customerUi.disclosure}>Disconnect Google sign-in</summary>
                  <form key={signedIn.id} method="post" className="mt-3" onSubmit={disconnectGoogle} aria-busy={pending === "disconnect-google"}>
                    <fieldset className="grid gap-3" disabled={Boolean(pending)}>
                      <p className="text-sm">You can still sign in with your Memora password. Existing sessions stay active.</p>
                      <input type="hidden" name="username" autoComplete="username" value={signedIn.email} />
                      <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" minLength={8} maxLength={128} required />
                      <button type="submit" className={`${destructiveButton} justify-self-start`}>
                        {pending === "disconnect-google" ? "Disconnecting…" : "Confirm disconnect"}
                      </button>
                    </fieldset>
                  </form>
                </details>
              )}
              <details>
                <summary className={customerUi.disclosure}>Sign out on all devices</summary>
                <p className="mt-3 text-sm">This revokes your Memora sessions on all devices.</p>
                <button type="button" className={`${destructiveButton} mt-3`} onClick={() => void logoutAll()} disabled={Boolean(pending)}>
                  {pending === "logout-all" ? "Signing out…" : "Confirm sign out on all devices"}
                </button>
              </details>
              <button
                type="button"
                className={textButton}
                onClick={() => void perform("logout", async () => {
                  acceptSession(await accountClient.logout(), "You're signed out.");
                })}
                disabled={Boolean(pending)}
              >
                {pending === "logout" ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </>
        ) : (
          <AccountAuthForm mode={mode} pending={pending} hasFeedback={Boolean(feedback)} openingGoogle={openingGoogle}
            feedbackId={feedbackId} invalidField={invalidField} clearFieldError={() => setFeedback(null)}
            setOpeningGoogle={setOpeningGoogle} email={email} emailInput={emailInput} setEmail={setEmail} submit={submit}
            resendCode={resendCode} chooseMode={chooseMode} googleAvailable={googleAvailable} destination={destination} />
        )}
      </section>
    </main>
  );
}
