"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { SiteFooter } from "@/components/ui/site-footer";
import { useStorefrontChromeScreen } from "@/components/ui/storefront-chrome-state";
import {
  accountClient, accountSessionChanged, AccountRequestError, getAccountSessionChannel, readAccountSessionPreview, type SettledAccountSession,
} from "@/lib/account-client";
import { accountRegistrationSchema, registrationPasswordHint } from "@/lib/account-registration";
import type { ProfilePatch, ProfileSection } from "@/lib/account-profile-edit";
import { AccountAuthForm, screens, type AuthSubmission, type Mode } from "./account-auth-form";
import { AuthenticationAction, authenticationTextAction } from "./authentication-fields";
import { AuthenticationLayout, AuthenticationLoading, AuthenticationScreen } from "./authentication-layout";
import { authenticationMode, rememberRecoveryEmail, setAuthenticationMode, takePasswordResetNotice } from "./authentication-navigation";
import { AccountGoogleConnection } from "./account-google-connection";
import { AccountWorkspace } from "./profile/account-workspace";
import { AccountWorkspaceLoading } from "./profile/account-workspace-loading";
import type { ProfileSecurityAction } from "./profile/account-security";

type Action = Mode | "resend" | "logout" | "profile" | ProfileSecurityAction;
type Feedback = { kind: "error" | "status"; message: string; field?: "otp"; action?: Action; verificationRequired?: boolean };

function codeNotice(expiresInSeconds?: number) {
  if (!expiresInSeconds) return "Check your email for a six-digit verification code.";
  const expiresIn = expiresInSeconds >= 60 ? Math.ceil(expiresInSeconds / 60) : expiresInSeconds;
  const unit = expiresInSeconds >= 60 ? "minute" : "second";
  return `Check your email for a six-digit code. It expires in ${expiresIn} ${unit}${expiresIn === 1 ? "" : "s"}.`;
}

export function MemoraAccount({ consultationEnabled, googleAvailable, linkGoogle = false, destination, entry, initialView, initialMode, signInBack }: {
  consultationEnabled: boolean; googleAvailable: boolean; destination?: string; initialView: ProfileSection;
  linkGoogle?: boolean; initialMode: Mode; entry?: string;
  signInBack?: ReactNode;
}) {
  const [session, setSession] = useState<SettledAccountSession | null>(null);
  const currentSession = useRef<SettledAccountSession | null>(null);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [registeredEmail, setRegisteredEmail] = useState<string>();
  const [checking, setChecking] = useState(true);
  const [checkingIdentity, setCheckingIdentity] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const [pending, setPending] = useState<Action | null>(null);
  const [openingGoogle, setOpeningGoogle] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const requests = useRef({ revision: 0, mutating: false, receivedChange: false, checkingIdentity: false, openingGoogle: false });
  const focusHeading = useRef(false);

  const commitSession = useCallback((next: SettledAccountSession | null) => {
    const previous = currentSession.current;
    if (previous?.state === "signed-in" && (next?.state !== "signed-in" || previous.account.id !== next.account.id)) {
      setFeedback(null);
    }
    currentSession.current = next;
    setSession(next);
  }, []);

  useLayoutEffect(() => {
    const preview = readAccountSessionPreview();
    if (preview) commitSession(preview);
  }, [commitSession]);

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
      if (event.persisted) { ongoing.openingGoogle = false; setOpeningGoogle(false); void checkSession(true); }
    };
    const restoreMode = () => {
      focusHeading.current = true;
      setMode(authenticationMode(new URLSearchParams(location.search).get("step")));
      setFeedback(null);
    };
    window.addEventListener("pageshow", restorePage);
    window.addEventListener("popstate", restoreMode);
    return () => {
      active = false;
      ongoing.revision++;
      channel?.removeEventListener("message", receive);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", restorePage);
      window.removeEventListener("popstate", restoreMode);
    };
  }, [checkSession]);

  const signedIn = session?.state === "signed-in" ? session.account : null;
  const sessionState = session?.state;
  useEffect(() => {
    if (sessionState !== "signed-out" || mode !== "login") return;
    const notice = takePasswordResetNotice();
    if (notice) queueMicrotask(() => setFeedback({ kind: "status", message: notice }));
  }, [sessionState, mode]);
  useStorefrontChromeScreen(signedIn && !destination && !linkGoogle ? "account-ready" : "authentication");
  useEffect(() => {
    if (signedIn && destination && !linkGoogle && !checking && !sessionError) window.location.replace(destination);
  }, [signedIn, destination, linkGoogle, checking, sessionError]);
  const title = !session ? "My Memora" : signedIn ? "Your Memora account" : screens[mode].title;

  useEffect(() => {
    if (focusHeading.current) {
      focusHeading.current = false;
      heading.current?.focus();
    }
  }, [title]);

  function chooseMode(nextMode: Mode, replace = false) {
    focusHeading.current = true;
    setAuthenticationMode(nextMode, replace);
    setMode(nextMode);
    setRegisteredEmail(undefined);
    setFeedback(null);
  }

  function startGoogle() {
    const ongoing = requests.current;
    if (ongoing.mutating || ongoing.openingGoogle || ongoing.checkingIdentity) return false;
    ongoing.openingGoogle = true;
    setOpeningGoogle(true);
    return true;
  }

  async function perform(action: Action, work: () => Promise<void>) {
    const ongoing = requests.current;
    if (ongoing.mutating || ongoing.checkingIdentity || ongoing.openingGoogle) return false;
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
      const invalidCode = action === "verify" && error instanceof AccountRequestError && [400, 401, 403, 404, 410, 422].includes(error.status);
      const message = invalidCode && error.status === 410 ? "That code has expired. Request a new code and try again."
        : error instanceof Error ? error.message : "Please try again.";
      const verificationRequired = action === "login" && error instanceof AccountRequestError && error.code === "email_verification_required";
      setFeedback({ kind: "error", message, action, field: invalidCode ? "otp" : undefined, verificationRequired });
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
    setAuthenticationMode("login", true);
    setMode("login");
    setRegisteredEmail(undefined);
    setFeedback({ kind: "status", message: status, action });
  }

  async function submit(values: AuthSubmission) {
    const { mode, email } = values;
    if (mode === "verify") {
      await perform(mode, async () => {
        acceptSession(await accountClient.confirm({ email, otp: values.otp }), "Your email is verified.");
      });
      return;
    }
    if (mode === "login") {
      await perform(mode, async () => {
        acceptSession(await accountClient.login({ email, password: values.password }), "You're signed in.");
      });
      return;
    }
    await perform(mode, async () => {
      const result = await accountClient.register({ email, fullName: values.fullName, password: values.password, confirmPassword: values.confirmPassword });
      chooseMode("verify", true);
      setEmail(email);
      setRegisteredEmail(email);
      setFeedback({ kind: "status", message: codeNotice(result.expiresInSeconds) });
    });
  }

  async function resendCode(email: string) {
    await perform("resend", async () => {
      const result = await accountClient.resend({ email });
      if (result.alreadyVerified) chooseMode("login", true);
      setFeedback({ kind: "status", message: result.alreadyVerified
        ? "This email is already verified. Sign in with your password."
        : "A new code was sent. Check your email.", action: "resend" });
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

  if (signedIn && destination && !linkGoogle) {
    if (sessionError && !checking) return <AuthenticationLayout destination={destination} entry={entry} backLink={signInBack}>
      <AuthenticationScreen title="My Memora">
        <CustomerNotice tone="error" appearance="panel">{sessionError}</CustomerNotice>
        <AuthenticationAction type="button" onClick={() => void checkSession()}>Try again</AuthenticationAction>
      </AuthenticationScreen>
    </AuthenticationLayout>;
    return <AuthenticationLoading destination={destination} entry={entry} backLink={signInBack} message="Opening your destination…" />;
  }

  if (signedIn && linkGoogle) return <AccountGoogleConnection key={signedIn.id} account={signedIn} destination={destination} entry={entry} backLink={signInBack} />;

  if (signedIn) return <>
    <AccountWorkspace key={signedIn.id} account={signedIn} consultationEnabled={consultationEnabled} initialView={initialView}
      pending={pending} checkingIdentity={checkingIdentity} checkingSession={checking} sessionError={sessionError} feedback={feedback}
      focusOnEntry={feedback?.kind === "status" && !feedback.action}
      onClear={() => setFeedback(null)} onRetry={() => void checkSession()} onSave={updateProfile} onSecurity={securitySettings}
      onLogout={() => void perform("logout", async () => { acceptSession(await accountClient.logout(), "You're signed out.", "logout"); })} />
    <SiteFooter edge="silk" animate={false} />
  </>;

  if (!session && checking && !sessionError && !destination && !entry && !linkGoogle && mode === "login") {
    return <AccountWorkspaceLoading consultationEnabled={consultationEnabled} section={initialView} />;
  }
  if (!session && checking && !sessionError) {
    return <AuthenticationLoading destination={destination} entry={entry} backLink={signInBack} />;
  }

  const notice = feedback && !feedback.field && <CustomerNotice appearance="panel" tone={feedback.kind === "error" ? "error" : "success"}>
    {feedback.message}
    {feedback.verificationRequired && <><br /><button type="button" className={authenticationTextAction} onClick={() => chooseMode("verify")}>Verify your email</button></>}
  </CustomerNotice>;
  const contextualDescription = destination?.startsWith("/design/") ? "Sign in to continue your design."
    : destination?.startsWith("/checkout") ? "Sign in to continue to checkout." : undefined;
  return <AuthenticationLayout destination={destination} entry={entry} backLink={signInBack}>
    <AuthenticationScreen key={session ? mode : "session"} title={title} ref={heading} description={session && screens[mode].description}>
      {linkGoogle && mode === "login" && <CustomerNotice appearance="panel">
        Use your existing Memora password. You can connect Google once you’re signed in.
      </CustomerNotice>}
      {!linkGoogle && mode === "login" && session && contextualDescription && <p className="-mt-2 text-sm text-customer-secondary">{contextualDescription}</p>}
      {sessionError && !checking && <CustomerNotice tone="error" appearance="panel">{sessionError}</CustomerNotice>}
      {!session ? <AuthenticationAction type="button" disabled={checking} onClick={() => void checkSession()}>Try again</AuthenticationAction>
        : <AccountAuthForm mode={mode} pending={pending ?? (checkingIdentity ? "session" : null)} openingGoogle={openingGoogle} startGoogle={startGoogle}
          otpError={feedback?.field === "otp" ? feedback.message : undefined}
          clearOtpError={() => { if (feedback?.field === "otp") setFeedback(null); }}
          email={mode === "verify" ? registeredEmail ?? email : email} fixedEmail={mode === "verify" && Boolean(registeredEmail)}
          setEmail={setEmail} submit={submit} feedback={notice} resendFeedback={mode === "verify" && feedback?.action === "resend"}
          rememberEmail={() => rememberRecoveryEmail(email)} resendCode={resendCode} chooseMode={chooseMode}
          googleAvailable={googleAvailable && !linkGoogle} destination={destination} entry={entry} />}
    </AuthenticationScreen>
  </AuthenticationLayout>;
}
