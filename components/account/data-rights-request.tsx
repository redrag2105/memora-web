"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { dataRightsRequest, dataRightsTypes } from "@/lib/data-rights";
import { accountClient } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { CustomerState, CustomerLoading } from "@/components/ui/customer-feedback";
import { CustomerAccess } from "@/components/ui/customer-access";
import { buttonVariants } from "@/components/ui/button";

const button = buttonVariants({ variant: "customer-primary", size: "customer", className: "w-fit" });
const secondary = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit" });
const field = "w-full min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3 py-2.5 focus-visible:outline-2";
const feedback = z.object({ error: z.string().max(300).optional(), ok: z.literal(true).optional(), requestNo: z.string().min(1).max(100).optional() });
type RequestInput = z.infer<typeof dataRightsRequest>;
const signInHref = accountSignInHref("/privacy/requests");

export function DataRightsWorkspace({ accountEnabled, guestEnabled }: { accountEnabled: boolean; guestEnabled: boolean }) {
  const [access, setAccess] = useState<"checking" | "account" | "guest" | "unavailable">(accountEnabled ? "checking" : "unavailable");
  useEffect(() => {
    if (!accountEnabled) return;
    let current = true;
    void accountClient.session().then(
      (session) => { if (current) setAccess(session.state === "signed-in" ? "account" : "guest"); },
      () => { if (current) setAccess("unavailable"); },
    );
    return () => { current = false; };
  }, [accountEnabled]);
  if (access === "checking") return <CustomerLoading>Loading privacy options…</CustomerLoading>;
  if (access === "account") return <DataRightsRequest audience="account" />;
  if (guestEnabled) return <>
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-sm text-customer-muted">Have a Memora account?</p>
      <Link href={signInHref} className={secondary}>Sign in</Link>
    </div>
    <DataRightsRequest audience="guest" />
  </>;
  return accountEnabled ? <CustomerAccess title="Submit a privacy request"
    description="Sign in so we can verify which account the request applies to." href={signInHref} />
    : <CustomerState appearance="story" title="Privacy requests unavailable" description="Please try again later." error />;
}

export function DataRightsRequest({ audience }: { audience: "account" | "guest" }) {
  const [step, setStep] = useState<"email" | "otp" | "request">(audience === "guest" ? "email" : "request");
  const [message, setMessage] = useState("");
  const [signIn, setSignIn] = useState(false);
  const [reference, setReference] = useState("");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [intent, setIntent] = useState<RequestInput>();

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const fields = new FormData(event.currentTarget);
    const verifying = step !== "request";
    const path = verifying ? "/api/guest/orders/verify"
      : audience === "account" ? "/api/account/privacy-requests" : "/api/guest/orders/privacy-requests";
    const request = intent ?? (verifying ? undefined : dataRightsRequest.safeParse({
      requestType: fields.get("type"), requestId: crypto.randomUUID(),
    }).data);
    if (!verifying && !request) return;
    const body = step === "email" ? { action: "request", email: fields.get("email") }
      : step === "otp" ? { action: "confirm", otp: fields.get("otp") } : request;
    if (!verifying) setIntent(request);
    busy.current = true;
    setPending(true);
    setMessage("");
    setSignIn(false);
    try {
      const response = await fetch(path, {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
        cache: "no-store", body: JSON.stringify(body),
      });
      const result = feedback.safeParse(await response.json()).data;
      if (response.status === 200 && verifying && result?.ok) {
        setStep(step === "email" ? "otp" : "request");
      } else if (response.status === 201 && !verifying && result?.requestNo) {
        setReference(result.requestNo);
      } else {
        if (!verifying && response.status === 401 && audience === "guest") setStep("email");
        if (response.status === 401 && audience === "account") setSignIn(true);
        setMessage(result?.error ?? "The request could not be confirmed. Try again.");
      }
    } catch {
      setMessage("The request could not be confirmed. Try again.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  if (reference) return <div role="status" className="grid gap-2 rounded-2xl border border-ring-primary/15 bg-white p-5">
    <p className="font-semibold">Privacy request received</p>
    <p className="text-sm">Keep this reference for any follow-up with Memora.</p>
    <p className="font-mono text-sm wrap-anywhere">{reference}</p>
  </div>;

  return <form onSubmit={send} aria-busy={pending} className="grid gap-4 rounded-2xl border border-ring-primary/15 bg-white p-5">
    <fieldset key={step} className="grid min-w-0 gap-4" disabled={pending}>
      {step === "email" && <label className="grid gap-1.5 text-sm font-medium">Email address
        <input name="email" type="email" autoComplete="email" maxLength={320} required className={field} />
      </label>}
      {step === "otp" && <label className="grid gap-1.5 text-sm font-medium">Six-digit code from your email
        <input name="otp" type="text" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required className={field} />
      </label>}
      {step === "request" && (intent ? <p className="font-medium">{dataRightsTypes[intent.requestType]}</p>
        : <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-2 text-sm font-semibold">Request type</legend>
          {Object.entries(dataRightsTypes).map(([type, label]) => <label key={type}
            className="flex cursor-pointer items-start gap-2 rounded-xl border border-ring-primary/15 px-3 py-2.5 text-sm transition-colors hover:bg-ring-primary/5 has-[:checked]:border-ring-primary/60">
            <input className="mt-0.5 size-4 shrink-0 accent-ring-primary" type="radio" name="type" value={type} required />
            <span>{label}</span>
          </label>)}
        </fieldset>)}
      {step === "request" && <p className="text-sm text-shop-muted">Memora reviews each request before processing it.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button className={button} type="submit">{pending ? "Working…" : step === "email" ? "Send code"
          : step === "otp" ? "Verify email" : intent ? "Retry request" : "Submit request"}</button>
        {step === "otp" && <button type="button" className="cursor-pointer px-1 py-2 text-sm underline underline-offset-4"
          onClick={() => { setMessage(""); setStep("email"); }}>Use a different email or resend</button>}
      </div>
    </fieldset>
    {message && <p role="alert" className="text-sm text-ring-primary wrap-anywhere">{message}</p>}
    {signIn && <Link href={signInHref} className={secondary}>Sign in again</Link>}
  </form>;
}
