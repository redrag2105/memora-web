"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AccountConsultation } from "@/components/account/account-consultation";
import { accountClient } from "@/lib/account-client";
import { ConsultationLoading } from "@/components/account/consultation-loading";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

type Audience = "account" | "guest";

const accessLink = "inline-flex min-h-9 items-center rounded-full border border-transparent px-3 text-xs font-semibold no-underline transition-colors hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary aria-[current=page]:border-ring-accent/35 aria-[current=page]:bg-white/75 motion-reduce:transition-none";

export function ConsultationWorkspace({ view, accountEnabled, guestEnabled, onViewChange, onReady, loadingInParent = false }: {
  view?: Audience;
  accountEnabled: boolean;
  guestEnabled: boolean;
  onViewChange?: (audience: Audience) => void;
  onReady?: () => void;
  loadingInParent?: boolean;
}) {
  const bothEnabled = accountEnabled && guestEnabled;
  const [pageAudience, setPageAudience] = useState(view);
  const selected = onViewChange ? view : pageAudience;
  const resolveDefault = bothEnabled && !selected;
  const [sessionAudience, setSessionAudience] = useState<Audience | "unavailable">();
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
  }, [resolveDefault, sessionAudience]);

  useEffect(() => {
    if (onViewChange) return;
    const restoreAudience = () => {
      const value = new URLSearchParams(window.location.search).get("view");
      setPageAudience(value === "account" || value === "guest" ? value : undefined);
    };
    window.addEventListener("popstate", restoreAudience);
    return () => window.removeEventListener("popstate", restoreAudience);
  }, [onViewChange]);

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
      {bothEnabled && (
        <nav aria-label="Consultation access" className="flex shrink-0 flex-wrap gap-0.5 px-4 pt-1 sm:px-5">
          {(["guest", "account"] as const).map((mode) => {
            const label = mode === "guest" ? "As a guest" : "With your account";
            const current = audience === mode ? "page" : undefined;
            return <button key={mode} type="button" onClick={() => switchAudience(mode)}
              aria-current={current} className={`cursor-pointer ${accessLink}`}>{label}</button>;
          })}
        </nav>
      )}
      {audience === "unavailable" && <p className="mx-4 mt-4 text-sm" role="alert">We couldn’t check your account. Choose how to continue.</p>}
      {opened.map((mode) => {
        const visible = audience === mode && ready.includes(mode);
        return (
          <div key={mode} ref={visible ? activePane : undefined} hidden={!visible}
            className={visible ? "flex min-h-0 min-w-0 flex-1 flex-col" : undefined}>
            <AccountConsultation audience={mode} visible={visible} onReady={markReady}
              canMoveGuest={mode === "account" && guestEnabled} />
          </div>
        );
      })}
      {loading && !loadingInParent && <ConsultationLoading />}
    </div>
  );
}
