"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { accountClaimHandbackSchema, claimHandbackHeader } from "@/lib/account-claim-handback";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { claimWorkspacePath, type ClaimAudience, type ClaimStatus } from "@/lib/account-claims";

type Handback = ReturnType<typeof accountClaimHandbackSchema.parse>;
type View = Handback | { state: "hidden" | "loading" | "error" | "expired" };
const pickupTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export function AccountClaimHandback({ claimId, page, listStatus, className, buttonClass, audience }: {
  claimId: string; page: number; listStatus?: ClaimStatus; className: string; buttonClass: string; audience: ClaimAudience;
}) {
  const active = useRef<AbortController | null>(null);
  const [view, setView] = useState<View>({ state: "hidden" });
  const hide = useCallback(() => {
    active.current?.abort();
    active.current = null;
    setView({ state: "hidden" });
  }, []);

  useEffect(() => {
    const channel = getAccountSessionChannel();
    const onSessionChange = ({ data }: MessageEvent<unknown>) => { if (data === accountSessionChanged) hide(); };
    const onVisibility = () => { if (document.hidden) hide(); };
    channel?.addEventListener("message", onSessionChange);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", hide);
    return () => {
      active.current?.abort();
      channel?.removeEventListener("message", onSessionChange);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", hide);
    };
  }, [hide]);

  const expiry = (view.state === "ready" || view.state === "verified") && view.expiresAt ? Date.parse(view.expiresAt) : undefined;
  useEffect(() => {
    if (expiry === undefined) return;
    const timer = window.setTimeout(() => setView({ state: "expired" }), Math.max(0, expiry - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiry]);

  async function load() {
    if (active.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setView({ state: "loading" });
    const query = new URLSearchParams({ page: String(page), claim: claimId, handback: "qr" });
    if (listStatus) query.set("status", listStatus);
    const request = () => fetch(`${claimWorkspacePath(audience)}?${query}`, {
      credentials: "same-origin", cache: "no-store", redirect: "error", signal, headers: { [claimHandbackHeader]: "show" },
    });
    try {
      let response = await request();
      if (audience === "account" && response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
        signal.throwIfAborted();
        response = await request();
      }
      if (!response.ok) throw new Error("Pickup code unavailable");
      const result = accountClaimHandbackSchema.parse(await response.json());
      signal.throwIfAborted();
      if (result.claimId !== claimId) throw new Error("Pickup code returned for another claim");
      setView("expiresAt" in result && result.expiresAt && Date.parse(result.expiresAt) <= Date.now() ? { state: "expired" } : result);
    } catch {
      if (!signal.aborted) setView({ state: "error" });
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  return (
    <section className={className} aria-labelledby="claim-handback-heading">
      <h3 id="claim-handback-heading" className="text-lg font-semibold">Service pickup</h3>
      {view.state === "ready" ? (
        <>
          <p className="mt-2 text-sm">Show this code to Store Staff to collect your ring.</p>
          <div className="mt-3 inline-block max-w-full rounded-xl border border-ring-primary/10 bg-white">
            <QRCodeSVG value={view.qrToken} size={180} level="M" marginSize={4} className="block h-auto max-w-full" title="Service pickup QR code" />
          </div>
          <p className="mt-2 text-sm">Code expires <time dateTime={view.expiresAt}>{pickupTime.format(new Date(view.expiresAt))}</time>.</p>
          <button type="button" className={`${buttonClass} mt-3`} onClick={hide}>Hide pickup code</button>
        </>
      ) : (
        <>
          {view.state === "verified" && <p className="mt-2 text-sm" role="status">Store Staff verified the code <time dateTime={view.verifiedAt}>{pickupTime.format(new Date(view.verifiedAt))}</time>.</p>}
          {view.state === "unavailable" && <p className="mt-2 text-sm" role="status">There is no active pickup code. Ask Store Staff to check your pickup.</p>}
          {view.state === "error" && <p className="mt-2 text-sm" role="alert">The pickup code could not be loaded.</p>}
          {view.state === "expired" && <p className="mt-2 text-sm" role="status">This pickup session expired. Check for a new code.</p>}
          <button type="button" className={`${buttonClass} mt-3 disabled:opacity-60`} disabled={view.state === "loading"} onClick={() => void load()}>
            {view.state === "loading" ? "Checking pickup…" : view.state === "hidden" ? "Show pickup code" : "Check pickup again"}
          </button>
        </>
      )}
    </section>
  );
}
