"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { accountClient, type SettledAccountSession } from "@/lib/account-client";
import { accountLoginPasswordSchema } from "@/lib/account-registration";
import { z } from "zod";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { AuthenticationAction, AuthenticationPasswordField, authenticationQuietAction, useAuthenticationValidation } from "./authentication-fields";
import { AuthenticationLayout, AuthenticationScreen, authenticationFormGap } from "./authentication-layout";

type Account = Extract<SettledAccountSession, { state: "signed-in" }>["account"];
const passwordCheck = z.object({ currentPassword: accountLoginPasswordSchema });

export function AccountGoogleConnection({ account, destination, entry, backLink }: {
  account: Account; destination?: string; entry?: string; backLink?: ReactNode;
}) {
  const [authorizationUrl, setAuthorizationUrl] = useState<string>();
  const [working, setWorking] = useState(false);
  const [started, setStarted] = useState(false);
  const [connected, setConnected] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>();
  const reading = useRef(false);
  const active = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { errors, validate, revalidate } = useAuthenticationValidation();
  const alreadyConnected = account.authProvider === "GOOGLE" || account.authProvider === "HYBRID";
  const connectable = account.authProvider === "LOCAL" && !connected;
  const continueTo = destination ?? "/profile?section=security";

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  useEffect(() => { heading.current?.focus(); }, [authorizationUrl, connected]);

  const checkConnection = useCallback(async (explicit: boolean) => {
    if (reading.current) return;
    reading.current = true;
    if (explicit) { setWorking(true); setFeedback(undefined); }
    try {
      const latest = await accountClient.recoverSession();
      if (!active.current) return;
      if (latest.state !== "signed-in" || latest.account.id !== account.id) {
        setStarted(false);
        setFeedback({ error: true, text: "Your session changed. Sign in with your Memora password again." });
      } else if (latest.account.authProvider === "HYBRID") {
        setStarted(false);
        setConnected(true);
        if (destination) window.location.replace(destination);
      } else if (explicit) {
        setFeedback({ text: "Google is still disconnected. Finish in the Google tab or restart with the email shown here." });
      }
    } catch {
      if (explicit && active.current) setFeedback({ error: true, text: "We couldn't check the connection. Please try again." });
    } finally {
      reading.current = false;
      if (explicit && active.current) setWorking(false);
    }
  }, [account.id, destination]);

  useEffect(() => {
    if (!started) return;
    const onFocus = () => { void checkConnection(false); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [checkConnection, started]);

  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reading.current) return;
    const form = event.currentTarget;
    const result = validate(form, passwordCheck);
    if (!result.success) return;
    reading.current = true;
    setWorking(true);
    setFeedback(undefined);
    try {
      const connected = await accountClient.connectGoogle({ accountId: account.id, currentPassword: result.data.currentPassword });
      if (!active.current) return;
      form.reset();
      setAuthorizationUrl(connected.authorizationUrl);
    } catch (cause) {
      if (active.current) setFeedback({ error: true, text: cause instanceof Error ? cause.message : "Google could not be connected. Try again." });
    } finally {
      reading.current = false;
      if (active.current) setWorking(false);
    }
  }

  const notice = feedback && <CustomerNotice appearance="panel" tone={feedback.error ? "error" : "neutral"}>{feedback.text}</CustomerNotice>;
  return <AuthenticationLayout destination={destination} entry={entry} backLink={backLink}>
    <AuthenticationScreen key={connected ? "connected" : authorizationUrl ? "provider" : "password"} ref={heading}
      title={connected ? "Google is connected." : "Connect Google."}
      description={connectable && (authorizationUrl ? "Choose the Google account with your MEMORA email." : "Confirm your password before connecting Google to this account.")}>
      {connectable && <p className="-mt-2 wrap-anywhere text-sm font-semibold text-customer-ink">{account.email}</p>}
      {connectable && !authorizationUrl && <form method="post" noValidate aria-busy={working} className={authenticationFormGap} onSubmit={prepare}
        onChange={(event) => revalidate(event.currentTarget, passwordCheck, "currentPassword")}>
        <input type="hidden" name="username" autoComplete="username" value={account.email} />
        <AuthenticationPasswordField name="currentPassword" label="Current Memora password" autoComplete="current-password"
          placeholder="Enter your password" error={errors.currentPassword} disabled={working} />
        {notice}
        <AuthenticationAction type="submit" pending={working} pendingLabel="Checking password…">Verify password</AuthenticationAction>
      </form>}
      {connectable && authorizationUrl && <div className="grid gap-3">
        <p className="text-sm leading-relaxed text-customer-muted">Google opens in a new tab. Return here once you’ve approved the connection.</p>
        {notice}
        {!started && <AuthenticationAction asChild>
          <a href={authorizationUrl} target="_blank" rel="noopener noreferrer" onClick={() => setStarted(true)}>Open Google</a>
        </AuthenticationAction>}
        {started && <AuthenticationAction type="button" pending={working} pendingLabel="Checking connection…"
          onClick={() => void checkConnection(true)}>Check connection</AuthenticationAction>}
        <button type="button" className={`${authenticationQuietAction} justify-self-center`} disabled={working} onClick={() => {
          setStarted(false);
          setAuthorizationUrl(undefined);
          setFeedback(undefined);
        }}>Start again</button>
      </div>}
      {connected && <CustomerNotice appearance="panel" tone="success">You can now sign in to this MEMORA account with Google.</CustomerNotice>}
      {!connected && alreadyConnected && <CustomerNotice appearance="panel">
        This Memora account already has a Google sign-in. If you selected a different Google account, check your sign-in methods in Security.
      </CustomerNotice>}
      {!connectable && !alreadyConnected && !connected && <CustomerNotice appearance="panel">This Memora account cannot connect Google here.</CustomerNotice>}
      <AuthenticationAction asChild variant={connectable ? "customer-secondary" : "customer-primary"}><StorefrontLink href={continueTo}>
        {connected || alreadyConnected ? "Continue" : "Continue without connecting"}
      </StorefrontLink></AuthenticationAction>
      {destination && alreadyConnected && !connected && <StorefrontLink href="/profile?section=security"
        className={`${authenticationQuietAction} justify-self-center`}>Open Security</StorefrontLink>}
    </AuthenticationScreen>
  </AuthenticationLayout>;
}
