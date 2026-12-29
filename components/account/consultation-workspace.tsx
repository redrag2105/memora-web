"use client";

import { buttonVariants } from "@/components/ui/button";
import { CustomerState } from "@/components/ui/customer-feedback";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AccountConsultation } from "@/components/account/account-consultation";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { consultationOwnerChanged } from "@/lib/consultation-claim";
import { ConsultationLoading } from "@/components/account/consultation-loading";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

type Audience = "account" | "guest";

const accessLink = buttonVariants({ variant: "customer-tertiary", size: "customer", className:
  "px-3 no-underline aria-[current=page]:border-ring-accent/55 aria-[current=page]:bg-customer-elevated" });

export function ConsultationWorkspace({ view, accountEnabled, guestEnabled, onViewChange, onReady, loadingInParent = false,
  templateId, productName, onNavigate, automatic = false, visible = true, suggestions }: {
  view?: Audience;
  accountEnabled: boolean;
  guestEnabled: boolean;
  onViewChange?: (audience: Audience) => void;
  onReady?: () => void;
  loadingInParent?: boolean;
  templateId?: string;
  productName?: string;
  onNavigate?: () => void;
  automatic?: boolean;
  visible?: boolean;
  suggestions?: readonly (readonly [string, string])[];
}) {
  const bothEnabled = accountEnabled && guestEnabled;
  const [pageAudience, setPageAudience] = useState(view);
  const selected = onViewChange ? view : pageAudience;
  const resolveDefault = bothEnabled && !selected;
  const [sessionAudience, setSessionAudience] = useState<Audience | "unavailable">();
  const [identity, setIdentity] = useState(0);
  const audience = selected ?? (bothEnabled ? sessionAudience : guestEnabled ? "guest" : "account");
  const [opened, setOpened] = useState<Audience[]>([]);
  const [ready, setReady] = useState<Audience[]>([]);
  const activePane = useRef<HTMLDivElement>(null);
  const presented = useRef(new Set<Audience>());
  const markReady = useCallback((mode: Audience) => setReady((previous) =>
    previous.includes(mode) ? previous : [...previous, mode]), []);
  if (audience && audience !== "unavailable" && !opened.includes(audience)) {
    setOpened([...opened, audience]);
  }
  const loading = audience !== "unavailable" && (!audience || !ready.includes(audience));

  useLayoutEffect(() => {
    if (loading) return;
    onReady?.();
    if (!audience || audience === "unavailable" || presented.current.has(audience)) return;
    presented.current.add(audience);
    if (prefersReducedMotion()) return;
    const reveal = activePane.current?.animate([{ opacity: 0.65 }, { opacity: 1 }], { duration: 150, easing: "ease-out" });
    return () => reveal?.cancel();
  }, [audience, loading, onReady]);

  useEffect(() => {
    if (!resolveDefault || sessionAudience) return;
    let active = true;
    // The account cookie is scoped to /api/account. Resolve the view through that existing session API.
    queueMicrotask(() => {
      if (!active) return;
      void accountClient.session().then(
        (session) => { if (active) setSessionAudience(session.state === "signed-in" ? "account" : "guest"); },
        () => { if (active) setSessionAudience("unavailable"); },
      );
    });
    return () => { active = false; };
  }, [resolveDefault, sessionAudience, identity]);

  const resolveAgain = useCallback(() => {
    setIdentity((version) => version + 1);
    setSessionAudience(undefined);
    setOpened([]);
    setReady([]);
    presented.current.clear();
  }, []);

  useEffect(() => {
    if (!automatic) return;
    const channel = getAccountSessionChannel();
    function sessionChange(event: MessageEvent<unknown>) {
      if (event.data === accountSessionChanged || event.data === consultationOwnerChanged) resolveAgain();
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) resolveAgain();
    }
    channel?.addEventListener("message", sessionChange);
    window.addEventListener(accountSessionChanged, resolveAgain);
    window.addEventListener("pageshow", restore);
    return () => {
      channel?.removeEventListener("message", sessionChange);
      window.removeEventListener(accountSessionChanged, resolveAgain);
      window.removeEventListener("pageshow", restore);
    };
  }, [automatic, resolveAgain]);

  useEffect(() => {
    if (onViewChange || automatic) return;
    const restoreAudience = () => {
      const value = new URLSearchParams(window.location.search).get("view");
      setPageAudience(value === "account" || value === "guest" ? value : undefined);
    };
    window.addEventListener("popstate", restoreAudience);
    return () => window.removeEventListener("popstate", restoreAudience);
  }, [automatic, onViewChange]);

  function switchAudience(mode: Audience) {
    if (audience === mode) return;
    if (onViewChange) {
      onViewChange(mode);
    } else {
      window.history.pushState(null, "", `/consultation?view=${mode}`);
      setPageAudience(mode);
    }
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {bothEnabled && !automatic && (
        <nav aria-label="Consultation access" className="flex shrink-0 flex-wrap gap-0.5 px-4 pt-1 sm:px-5">
          {(["guest", "account"] as const).map((mode) => {
            const label = mode === "guest" ? "As a guest" : "With your account";
            const current = audience === mode ? "page" : undefined;
            return <button key={mode} type="button" onClick={() => switchAudience(mode)}
              aria-current={current} className={accessLink}>{label}</button>;
          })}
        </nav>
      )}
      {audience === "unavailable" && <div className="px-4 py-3">
        <CustomerState artwork="consultation" appearance={automatic ? "compact" : "story"} title="Session unavailable"
          description={automatic ? "We couldn’t check your session. Please try again." : "We couldn’t check your account. Choose how to continue above."} error>
          {automatic && <button type="button" onClick={resolveAgain}>Try again</button>}
        </CustomerState>
      </div>}
      {opened.map((mode) => {
        const active = audience === mode && ready.includes(mode);
        return (
          <div key={`${identity}:${mode}`} ref={active ? activePane : undefined} hidden={!active}
            className={active ? "flex min-h-0 min-w-0 flex-1 flex-col" : undefined}>
            <AccountConsultation audience={mode} visible={visible && active} onReady={markReady} templateId={templateId} onNavigate={onNavigate}
              concierge={automatic} suggestions={suggestions} productName={productName}
              onGuestChat={!automatic && bothEnabled && mode === "account" ? () => switchAudience("guest") : undefined}
              canMoveGuest={mode === "account" && guestEnabled} />
          </div>
        );
      })}
      {loading && !loadingInParent && (automatic
        ? <p role="status" className="px-4 py-3 text-sm text-customer-muted">Opening conversation…</p>
        : <ConsultationLoading />)}
    </div>
  );
}
