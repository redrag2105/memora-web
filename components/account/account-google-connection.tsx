"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { accountClient, type SettledAccountSession } from "@/lib/account-client";
import { AccountField } from "./account-form";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

type Account = Extract<SettledAccountSession, { state: "signed-in" }>["account"];

export function AccountGoogleConnection({ account, destination }: { account: Account; destination?: string }) {
  const [authorizationUrl, setAuthorizationUrl] = useState<string>();
  const [working, setWorking] = useState(false);
  const [started, setStarted] = useState(false);
  const [connected, setConnected] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>();
  const reading = useRef(false);
  const alreadyConnected = account.authProvider === "GOOGLE" || account.authProvider === "HYBRID";
  const connectable = account.authProvider === "LOCAL" && !connected;
  const continueTo = destination ?? "/profile?section=security";

  const checkConnection = useCallback(async (explicit: boolean) => {
    if (reading.current) return;
    reading.current = true;
    if (explicit) { setWorking(true); setFeedback(undefined); }
    try {
      const latest = await accountClient.recoverSession();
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
      if (explicit) setFeedback({ error: true, text: "We couldn't check the connection. Please try again." });
    } finally {
      reading.current = false;
      if (explicit) setWorking(false);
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
    if (working) return;
    const form = event.currentTarget;
    const { currentPassword } = Object.fromEntries(new FormData(form));
    if (typeof currentPassword !== "string") return;
    setWorking(true);
    setFeedback(undefined);
    try {
      const result = await accountClient.connectGoogle({ accountId: account.id, currentPassword });
      form.reset();
      setAuthorizationUrl(result.authorizationUrl);
    } catch (cause) {
      setFeedback({ error: true, text: cause instanceof Error ? cause.message : "Google could not be connected. Try again." });
    } finally {
      setWorking(false);
    }
  }

  return <main className={cn(customerUi.page, "px-4 pb-16 sm:px-8")}>
    <section aria-labelledby="connect-google-title" className={cn(customerUi.panel, "mx-auto mt-8 grid w-full max-w-md gap-4 sm:mt-14 sm:p-8")}>
      <CustomerPageHeading id="connect-google-title">Connect Google</CustomerPageHeading>
      {connectable && <p className="text-sm text-customer-muted">
        Choose the Google account that uses this email.
        <strong className="mt-1 block text-customer-ink [overflow-wrap:anywhere]">{account.email}</strong>
      </p>}
      {connectable && !authorizationUrl && <form method="post" aria-busy={working} className="grid gap-4" onSubmit={prepare}>
        <input type="hidden" name="username" autoComplete="username" value={account.email} />
        <AccountField name="currentPassword" label="Current Memora password" type="password" autoComplete="current-password"
          minLength={8} maxLength={128} required disabled={working} />
        <Button type="submit" variant="customer-primary" size="customer" pending={working} pendingLabel="Checking password…">Verify password</Button>
      </form>}
      {connectable && authorizationUrl && <div className="grid gap-3">
        <p className="text-sm text-customer-muted">Google opens in a new tab. Return here once you’ve approved the connection.</p>
        {!started && <Button asChild variant="customer-primary" size="customer">
          <a href={authorizationUrl} target="_blank" rel="noopener noreferrer" onClick={() => setStarted(true)}>Open Google <ArrowUpRight aria-hidden /></a>
        </Button>}
        {started && <Button type="button" variant="customer-primary" size="customer" pending={working} pendingLabel="Checking connection…"
          onClick={() => void checkConnection(true)}>Check connection</Button>}
        <Button type="button" variant="customer-tertiary" size="customer" disabled={working} onClick={() => {
          setStarted(false);
          setAuthorizationUrl(undefined);
          setFeedback(undefined);
        }}>Start again</Button>
      </div>}
      {feedback && <CustomerNotice tone={feedback.error ? "error" : "neutral"}>{feedback.text}</CustomerNotice>}
      {connected && <CustomerNotice tone="neutral">Google is connected to this Memora account.</CustomerNotice>}
      {!connected && alreadyConnected && <CustomerNotice tone="neutral">
        This Memora account already has a Google sign-in. If you selected a different Google account, check your sign-in methods in Security.
      </CustomerNotice>}
      {!connectable && !alreadyConnected && !connected && <CustomerNotice tone="neutral">This Memora account cannot connect Google here.</CustomerNotice>}
      <Button asChild variant="customer-secondary" size="customer"><StorefrontLink href={continueTo}>
        {connected || alreadyConnected ? "Continue" : "Continue without connecting"}
      </StorefrontLink></Button>
      {destination && alreadyConnected && !connected && <Button asChild variant="customer-tertiary" size="customer">
        <StorefrontLink href="/profile?section=security">Open Security</StorefrontLink>
      </Button>}
    </section>
  </main>;
}
