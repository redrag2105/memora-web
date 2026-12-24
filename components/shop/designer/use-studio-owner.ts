"use client";

import { createContext, useEffect, useState } from "react";
import { accountClient, accountSessionChanged, AccountRequestError, getAccountSessionChannel, withCurrentAccountSession, type SettledAccountSession } from "@/lib/account-client";
import { getGuestSessionChannel, guestSessionChanged, guestSessionRestarted } from "@/lib/guest-session-client";

export type StudioOwner = { key: string; accountId?: string };

export function sameStudioOwner(owner: StudioOwner, session: SettledAccountSession) {
  return session.state === "signed-in" ? owner.accountId === session.account.id : owner.key === "guest";
}

export function verifyStudioAccount(owner: StudioOwner, signal: AbortSignal) {
  return withCurrentAccountSession(async (session) => {
    signal.throwIfAborted();
    if (!owner.accountId || !sameStudioOwner(owner, session)) throw new Error("Account changed");
  });
}

export function useStudioOwner(verifyAccount = false) {
  const [owner, setOwner] = useState<StudioOwner | null>();
  const [generation, setGeneration] = useState(0);
  const [checking, setChecking] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let sequence = 0;
    let closed = false;
    let verifying = false;
    async function read(invalidate = false, restartGuest = false) {
      if (!invalidate && verifying) return;
      const run = ++sequence;
      if (invalidate) {
        verifying = true;
        setChecking(true);
      }
      try {
        const session = await (verifyAccount && invalidate ? withCurrentAccountSession(async (value) => value) : accountClient.session());
        let next: StudioOwner = { key: "guest" };
        if (session.state === "signed-in") {
          const input = new TextEncoder().encode(`memora-studio-draft-v1:${session.account.id}`);
          const digest = await crypto.subtle.digest("SHA-256", input);
          const key = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
          next = { key: `account-${key}`, accountId: session.account.id };
        }
        if (!closed && run === sequence) {
          if (restartGuest && next.key === "guest") setGeneration((previous) => previous + 1);
          setFailed(false);
          setOwner((current) => current?.key === next.key ? current : next);
        }
      } catch (cause) {
        if (!closed && run === sequence) {
          const signedOut = verifyAccount && cause instanceof AccountRequestError && cause.status === 401;
          setFailed(!signedOut);
          setOwner((current) => signedOut ? { key: "guest" } : verifyAccount ? current ?? null : invalidate ? null : current ?? null);
        }
      } finally {
        if (!closed && run === sequence) {
          verifying = false;
          setChecking(false);
        }
      }
    }
    function scopeChanged() { void read(true); }
    function recheck() { void read(); }
    function onMessage(event: MessageEvent<unknown>) { if (event.data === accountSessionChanged) scopeChanged(); }
    function guestChanged(event: MessageEvent<unknown> | Event) {
      if (!(event instanceof MessageEvent) || event.data === guestSessionChanged) void read(true, true);
    }
    function restore(event: PageTransitionEvent) { if (event.persisted) scopeChanged(); }
    const channel = getAccountSessionChannel();
    const guest = getGuestSessionChannel();
    channel?.addEventListener("message", onMessage);
    guest?.addEventListener("message", guestChanged);
    window.addEventListener(accountSessionChanged, scopeChanged);
    window.addEventListener(guestSessionRestarted, guestChanged);
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", restore);
    void read(verifyAccount);
    return () => {
      closed = true;
      channel?.removeEventListener("message", onMessage);
      guest?.removeEventListener("message", guestChanged);
      window.removeEventListener(accountSessionChanged, scopeChanged);
      window.removeEventListener(guestSessionRestarted, guestChanged);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", restore);
    };
  }, [attempt, verifyAccount]);
  return { owner, generation, checking, failed, retry: () => setAttempt((previous) => previous + 1) };
}

export const StudioOwnerContext = createContext<ReturnType<typeof useStudioOwner> | null>(null);
