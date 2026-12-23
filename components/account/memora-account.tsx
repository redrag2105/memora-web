"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { accountPrimaryButton as primaryButton } from "@/components/account/account-form";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useStorefrontChromeScreen } from "@/components/ui/storefront-chrome-state";
import {
  accountClient, accountSessionChanged, AccountRequestError, getAccountSessionChannel, type SettledAccountSession,
} from "@/lib/account-client";
import { accountRegistrationSchema, registrationPasswordHint } from "@/lib/account-registration";
import type { ProfilePatch, ProfileSection } from "@/lib/account-profile-edit";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { AccountAuthForm, screens, type Mode } from "./account-auth-form";
import { AccountGoogleConnection } from "./account-google-connection";
import { AccountWorkspace } from "./profile/account-workspace";
import { AccountWorkspaceLoading } from "./profile/account-workspace-loading";
import type { ProfileSecurityAction } from "./profile/account-security";

type Action = Mode | "resend" | "logout" | "profile" | ProfileSecurityAction;
type Feedback = { kind: "error"; message: string; field?: string; action?: Action } | { kind: "status"; message: string; action?: Action };

function codeNotice(expiresInSeconds?: number) {
  if (!expiresInSeconds) return "Check your email for a six-digit verification code.";
  const expiresIn = expiresInSeconds >= 60 ? Math.ceil(expiresInSeconds / 60) : expiresInSeconds;
  const unit = expiresInSeconds >= 60 ? "minute" : "second";
  return `Check your email for a six-digit code. It expires in ${expiresIn} ${unit}${expiresIn === 1 ? "" : "s"}.`;
}

export function MemoraAccount({ consultationEnabled, googleAvailable, linkGoogle = false, destination, initialView, preset, signInBack }: {
  consultationEnabled: boolean; googleAvailable: boolean; destination?: string; initialView: ProfileSection;
  linkGoogle?: boolean;
  preset?: { name: ReactNode; size: string; engraving?: string };
  signInBack?: ReactNode;
}) {
  const [session, setSession] = useState<SettledAccountSession | null>(null);
  const currentSession = useRef<SettledAccountSession | null>(null);
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [checking, setChecking] = useState(true);
  const [checkingIdentity, setCheckingIdentity] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const [pending, setPending] = useState<Action | null>(null);
  const [openingGoogle, setOpeningGoogle] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const feedbackId = useId();
  const invalidField = mode === "register" && feedback?.kind === "error" ? feedback.field : undefined;
  const heading = useRef<HTMLHeadingElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const requests = useRef({ revision: 0, mutating: false, receivedChange: false, checkingIdentity: false });
  const focusHeading = useRef(false);

  const commitSession = useCallback((next: SettledAccountSession | null) => {
    const previous = currentSession.current;
    if (previous?.state === "signed-in" && (next?.state !== "signed-in" || previous.account.id !== next.account.id)) {
      setFeedback(null);
    }
    currentSession.current = next;
    setSession(next);
  }, []);

  const checkSession = useCallback(async (checkIdentity = false) => {
    const ongoing = requests.current;
    if (ongoing.mutating) {
      ongoing.receivedChange ||= checkIdentity;
      return;
    }
    const revision = ++ongoing.revision;
    ongoing.checkingIdentity ||= checkIdentity;
    if (ongoing.checkingIdentity) setCheckingIdentity(true);
    setChecking(true);
    try {
      const current = await accountClient.session();
      if (ongoing.revision !== revision) return;
      commitSession(current);
      setSessionError("");
    } catch (error) {
      if (ongoing.revision !== revision) return;
      if (ongoing.checkingIdentity || (error instanceof AccountRequestError && [401, 403].includes(error.status))) commitSession(null);
      setSessionError(error instanceof Error ? error.message : "Could not check your session.");
    } finally {
      if (ongoing.revision === revision) {
        ongoing.checkingIdentity = false;
        setCheckingIdentity(false);
        setChecking(false);
      }
    }
  }, [commitSession]);

  useEffect(() => {
    let active = true;
    const ongoing = requests.current;
    const refresh = () => { if (active) void checkSession(); };
    const channel = getAccountSessionChannel();
    const receive = ({ data }: MessageEvent<unknown>) => {
      if (data === accountSessionChanged) void checkSession(true);
    };
    channel?.addEventListener("message", receive);
    queueMicrotask(refresh);
    window.addEventListener("focus", refresh);
    const restorePage = (event: PageTransitionEvent) => {
      if (event.persisted) { setOpeningGoogle(false); void checkSession(true); }
    };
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
  useStorefrontChromeScreen(signedIn ? "account-ready" : session?.state === "signed-out" ? "authentication" : undefined);
  useEffect(() => {
    if (signedIn && destination && !linkGoogle) window.location.replace(destination);
  }, [signedIn, destination, linkGoogle]);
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
    if (ongoing.mutating || ongoing.checkingIdentity) return false;
    ongoing.mutating = true;
    ongoing.revision++;
    setChecking(false);
    setFeedback(null);
    setSessionError("");
    setPending(action);
    try {
      await work();
      return true;
    } catch (error) {
      if (currentSession.current?.state === "signed-in" && error instanceof AccountRequestError && [401, 403, 409].includes(error.status)) {
        ongoing.receivedChange = true;
      }
      setFeedback({ kind: "error", message: error instanceof Error ? error.message : "Please try again.", action });
      return false;
    } finally {
      ongoing.mutating = false;
      setPending(null);
      if (ongoing.receivedChange) {
        ongoing.receivedChange = false;
        void checkSession(true);
      }
    }
  }

  function acceptSession(next: SettledAccountSession, status: string, action?: Action) {
    focusHeading.current = next.state !== session?.state || mode !== "login";
    commitSession(next);
    setMode("login");
    setFeedback({ kind: "status", message: status, action });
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

  async function updateProfile(patch: ProfilePatch) {
    if (!signedIn) return false;
    return perform("profile", async () => {
      const updated = await accountClient.updateProfile({ accountId: signedIn.id, ...patch });
      if (updated.state === "signed-in" && updated.account.id !== signedIn.id) {
        throw new AccountRequestError("Your signed-in account changed. Check your session and try again.", 409);
      }
      acceptSession(updated, updated.state === "signed-in" ? "Your details have been updated." : "Your session expired. Sign in again.", "profile");
    });
  }

  async function securitySettings(action: ProfileSecurityAction, form: HTMLFormElement) {
    if (!signedIn) return false;
    const accountId = signedIn.id;
    if (action === "logout-all") return perform(action, async () => {
      const updated = await accountClient.logoutAll(accountId);
      acceptSession(updated, updated.state === "signed-out" && updated.completed
        ? "Your Memora sessions have been revoked." : "Your session expired. Sign in again.", action);
    });

    const fields = new FormData(form);
    const currentPassword = String(fields.get("currentPassword") ?? "");
    if (action === "disconnect-google") {
      if (signedIn.authProvider !== "HYBRID") return false;
      return perform(action, async () => {
        form.reset();
        const updated = await accountClient.disconnectGoogle({ accountId, currentPassword });
        acceptSession(updated, updated.state === "signed-in"
          ? "Google sign-in was disconnected. Your Memora password still works." : "Your session expired. Sign in again.", action);
      });
    }

    if (signedIn.authProvider === "GOOGLE") return false;
    const password = String(fields.get("password") ?? "");
    const confirmPassword = String(fields.get("confirmPassword") ?? "");
    const invalid = !accountRegistrationSchema.shape.password.safeParse(password).success ? "password"
      : password !== confirmPassword ? "confirmPassword" : undefined;
    if (invalid) {
      setFeedback({ kind: "error", message: invalid === "password" ? registrationPasswordHint : "Your new passwords do not match.", action });
      form.querySelector<HTMLInputElement>(`[name="${invalid}"]`)?.focus();
      return false;
    }
    return perform(action, async () => {
      const updated = await accountClient.changePassword({ accountId, currentPassword, password, confirmPassword });
      form.reset();
      setEmail(signedIn.email);
      acceptSession(updated, updated.state === "signed-out" && updated.completed
        ? "Your password has been changed. Sign in with your new password." : "Your session expired. Sign in again.", action);
    });
  }

  if ((!session && checking) || (signedIn && destination && !linkGoogle)) {
    return <AccountWorkspaceLoading consultationEnabled={consultationEnabled} section={initialView} />;
  }

  if (signedIn && linkGoogle) return <AccountGoogleConnection key={signedIn.id} account={signedIn} destination={destination} />;

  if (signedIn) return <AccountWorkspace key={signedIn.id} account={signedIn} consultationEnabled={consultationEnabled} initialView={initialView}
    pending={pending} checkingIdentity={checkingIdentity} checkingSession={checking} sessionError={sessionError} feedback={feedback}
    focusOnEntry={feedback?.kind === "status" && !feedback.action}
    onClear={() => setFeedback(null)} onRetry={() => void checkSession()} onSave={updateProfile} onSecurity={securitySettings}
    onLogout={() => void perform("logout", async () => { acceptSession(await accountClient.logout(), "You're signed out.", "logout"); })} />;

  return (
    <main className={cn(customerUi.page, "px-4 pb-16 sm:px-8")}>
      <section aria-labelledby="memora-account-title" className={cn(customerUi.panel, "mx-auto mt-8 w-full max-w-md sm:mt-14 sm:p-8")}>
        <CustomerPageHeading id="memora-account-title" ref={heading} tabIndex={-1} className="text-[clamp(2.5rem,5vw,3.5rem)]">
          {title}
        </CustomerPageHeading>
        {linkGoogle && mode === "login" && <p className="mt-3 text-sm text-customer-muted">
          Use your existing Memora password. You can connect Google once you’re signed in.
        </p>}
        {preset && destination && <div className="mt-3 grid gap-1.5 text-sm text-customer-muted">
          {preset.name}
          <p>{[`Size ${preset.size}`, preset.engraving].filter(Boolean).join(" · ")}</p>
          <p>Your selections are saved. After signing in, review your ring and continue when you’re ready.</p>
          <Link href={destination} className="w-fit py-2 font-medium text-customer-ink underline underline-offset-4">Back to your ring</Link>
        </div>}
        {signInBack}
        {feedback && <CustomerNotice id={feedbackId} tone={feedback.kind === "error" ? "error" : "neutral"} className="mt-3">{feedback.message}</CustomerNotice>}
        {sessionError && !checking && <CustomerNotice tone="error" className="mt-3">{sessionError}</CustomerNotice>}
        {!session ? <button type="button" className={`${primaryButton} mt-5`} onClick={() => void checkSession()}>Try again</button>
          : <AccountAuthForm mode={mode} pending={pending} hasFeedback={Boolean(feedback)} openingGoogle={openingGoogle}
            feedbackId={feedbackId} invalidField={invalidField} clearFieldError={() => setFeedback(null)}
            setOpeningGoogle={setOpeningGoogle} email={email} emailInput={emailInput} setEmail={setEmail} submit={submit}
            resendCode={resendCode} chooseMode={chooseMode} googleAvailable={googleAvailable && !linkGoogle} destination={destination} />}
      </section>
    </main>
  );
}
