"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { AccountField, accountPrimaryButton, accountTextButton } from "@/components/account/account-form";
import { MemoryPhotos } from "@/components/account/memory-photos";
import { MemoryPoster } from "@/components/account/memory-poster";
import { memoryLayout } from "@/lib/memory-kit";
import { Skeleton } from "@/components/ui/skeleton";
import lens from "./memory-lens.module.css";
import { MemoryMedia } from "@/components/account/memory-media";
import { MemoryArScanner } from "@/components/account/memory-ar-scanner";
import { memoryRecipientView } from "@/lib/memory-recipient";

type Recipient = z.output<typeof memoryRecipientView>;
type Screen = Recipient | { state: "loading" | "check" | "concealed" | "expired" | "content-changed" | "end-failed" } |
  { state: "revealing"; contentHeight: number };
type Action = { action: "challenge" | "dismiss-invitation" } | { action: "redeem"; otp: string } | { action: "unlock"; pin: string };
const endpoint = "/api/memory/invitation";
const issue = z.object({ error: z.string().min(1).max(240), code: z.string().optional() });
const unavailable = "This memory could not be opened. Try again.";
const noAccess = "This invitation is unavailable. Ask the sender for a new invitation.";
const dismissFailed = "Could not dismiss this invitation. Check access before trying again.";
const expiryFormat = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" });

export function MemoryRecipient() {
  const [screen, setScreen] = useState<Screen>({ state: "loading" });
  const [clock, setClock] = useState(() => Date.now());
  const [pending, setPending] = useState<"check" | Action["action"] | "end" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revealed, setRevealed] = useState(false);
  const active = useRef<AbortController | null>(null);
  const notes = useRef<HTMLElement | null>(null);
  const poster = useRef<HTMLDivElement>(null);
  const revealRequested = useRef(false);
  const channel = useRef<BroadcastChannel | null>(null);

  const conceal = useCallback((state: "check" | "concealed" | "expired" | "unavailable" | "content-changed" = "concealed") => {
    if (notes.current) notes.current.hidden = true;
    active.current?.abort();
    active.current = null;
    setPending(null);
    setError("");
    setNotice("");
    revealRequested.current = false;
    setRevealed(false);
    setScreen({ state });
  }, []);

  const send = useCallback(async (action?: Action | "view" | "end", arView?: string, reopen = false) => {
    if (active.current || document.hidden) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    const dismissing = typeof action === "object" && action.action === "dismiss-invitation";
    setPending(typeof action === "object" ? action.action : action === "end" ? "end" : "check");
    setError("");
    setNotice("");
    if (action === "view" && (arView || reopen)) {
      revealRequested.current = true;
      setRevealed(false);
      const previous = poster.current ?? notes.current;
      const contentHeight = Math.min(680, Math.max(160, previous?.offsetHeight ?? 160));
      if (notes.current) notes.current.hidden = true;
      setScreen({ state: "revealing", contentHeight });
    }
    if (action === "end") {
      if (notes.current) notes.current.hidden = true;
      setScreen({ state: "concealed" });
    }

    try {
      const response = await fetch(action === "view" ? `${endpoint}?view=notes` : endpoint, {
        credentials: "same-origin", cache: "no-store", redirect: "error", signal,
        method: action === "end" ? "DELETE" : typeof action === "object" ? "POST" : "GET",
        ...(typeof action === "object" && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) }),
        ...(action === "view" && arView && { headers: { "X-Memory-AR-View": arView } }),
      });
      const payload: unknown = await response.json().catch(() => null);
      signal.throwIfAborted();
      if (document.hidden) return;
      if (!response.ok) {
        const failure = issue.safeParse(payload).data;
        if (action === "end") setScreen({ state: "end-failed" });
        else if (response.status === 410) setScreen({ state: "unavailable" });
        else if (dismissing || failure?.code === "uncertain" ||
            (typeof action === "object" && (response.status === 409 || (action.action === "redeem" && response.status === 429)))) {
          setScreen({ state: "check" });
        }
        else if (!action || action === "view") setScreen({ state: action === "view" ? "concealed" : "check" });
        setError(failure?.error ?? (action === "end" ? "Could not end access. Try again." : dismissing ? dismissFailed : unavailable));
        return;
      }
      const value = memoryRecipientView.parse(payload);
      const now = Date.now();
      setClock(now);
      if (value.state === "ready" && value.expiresAt > now && revealRequested.current) {
        revealRequested.current = false;
        setRevealed(true);
      } else if (value.state !== "locked") {
        revealRequested.current = false;
        setRevealed(false);
      }
      setScreen(value.state === "ready" && value.expiresAt <= now ? { state: "expired" } : value);
      if (action === "end") channel.current?.postMessage("ended");
      if (typeof action === "object" && value.state === "verified") {
        if (action.action === "redeem") {
          setNotice("Your email code was verified.");
          channel.current?.postMessage("changed");
        } else if (dismissing) setNotice("You can reopen the previous memory on this browser.");
        else if (action.action === "challenge") setNotice("This invitation is unavailable. You can still open the previous memory.");
      }
    } catch {
      if (!signal.aborted) {
        if (action === "end") setScreen({ state: "end-failed" });
        else if (dismissing) setScreen({ state: "check" });
        else if (!action || action === "view") setScreen({ state: action === "view" ? "concealed" : "check" });
        setError(action === "end" ? "Could not end access. Try again." : dismissing ? dismissFailed : unavailable);
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPending(null);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel !== "undefined") channel.current = new BroadcastChannel("memora-invited-memory");
    const update = (event: MessageEvent<unknown>) => {
      if (event.data === "ended") conceal("unavailable");
      if (event.data === "changed") conceal("check");
    };
    channel.current?.addEventListener("message", update);
    const hide = () => {
      if (notes.current) conceal();
      else if (active.current) conceal("check");
    };
    const visibility = () => { if (document.hidden) hide(); };
    window.addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", visibility);
    if (document.hidden) conceal("check");
    else void send();
    return () => {
      active.current?.abort();
      active.current = null;
      channel.current?.close();
      channel.current = null;
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [conceal, send]);

  useEffect(() => {
    if (screen.state === "locked" && revealRequested.current) {
      document.querySelector<HTMLInputElement>('input[name="pin"]')?.focus();
    }
    if (screen.state !== "ready" || !revealed) return;
    const frame = requestAnimationFrame(() => {
      const destination = poster.current ?? notes.current;
      if (!destination || screen.expiresAt <= Date.now()) return;
      destination.focus({ preventScroll: true });
      destination.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [revealed, screen]);

  const deadline = screen.state === "ready" || screen.state === "code" ? screen.expiresAt : undefined;
  const retryAt = screen.state === "code" ? screen.retryAt : undefined;
  useEffect(() => {
    if (screen.state === "ready" && deadline !== undefined) {
      const timer = window.setTimeout(() => conceal("expired"), Math.max(0, deadline - Date.now()));
      return () => window.clearTimeout(timer);
    }
    if (screen.state !== "code") return;
    const next = [deadline, retryAt].filter((value): value is number => value !== undefined && value > clock);
    if (!next.length) return;
    const timer = window.setTimeout(() => setClock(Date.now()), Math.max(1, Math.min(...next) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [clock, conceal, deadline, retryAt, screen.state]);

  function submit(event: FormEvent<HTMLFormElement>, action: "redeem" | "unlock") {
    event.preventDefault();
    if (active.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const value = fields.get(action === "redeem" ? "otp" : "pin");
    form.reset();
    if (typeof value !== "string" || !(action === "redeem" ? /^\d{6}$/ : /^\d{4,6}$/).test(value)) return;
    void send(action === "redeem" ? { action, otp: value } : { action, pin: value });
  }

  const codeExpired = screen.state === "code" && deadline !== undefined && deadline <= clock;
  const canResend = screen.state === "code" && retryAt !== undefined && retryAt <= clock;
  const posterLayout = screen.state === "ready" && screen.poster ? memoryLayout(screen.template) : undefined;
  const inPoster = new Set(posterLayout && screen.state === "ready" ? screen.posterTextIds : undefined);
  const extraNotes = screen.state === "ready" ? screen.notes.filter(({ id }) => !inPoster.has(id)) : [];
  const photoInPoster = new Set(posterLayout && screen.state === "ready" ? Object.values(screen.poster?.photos ?? {}).map(({ id }) => id) : []);
  const extraPhotos = screen.state === "ready" ? screen.photos?.items.filter(({ id }) => !photoInPoster.has(id)) : undefined;
  const inviting = screen.state === "invitation" || screen.state === "code";
  const canEnd = !inviting && !["loading", "unavailable"].includes(screen.state);

  return (
    <section className="mx-auto mt-8 max-w-xl rounded-3xl border border-ring-primary/12 bg-white/75 p-5 sm:mt-14 sm:p-8"
      aria-labelledby="invited-memory-title" aria-busy={pending !== null}>
      <h1 id="invited-memory-title" className="font-serif text-4xl leading-tight sm:text-5xl">Shared memory</h1>
      {error && <p className="mt-4 wrap-anywhere text-sm text-red-800" role="alert">{error}</p>}
      {notice && <p className="mt-4 text-sm" role="status">{notice}</p>}
      {screen.state !== "revealing" && (pending === "check" || screen.state === "loading") &&
        <p className="mt-4 text-sm" role="status">Checking access…</p>}
      {screen.state === "unavailable" && <p className="mt-4 text-sm" role="status">{noAccess}</p>}
      {screen.state === "check" && <button type="button" className={`${accountPrimaryButton} mt-5`} disabled={pending !== null} onClick={() => void send()}>
        Check access
      </button>}
      {screen.state === "invitation" && <>
        <p className="mt-4 text-sm">Continue here with an email code, or open the invitation in the Memora app.</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" className={accountPrimaryButton} disabled={pending !== null} onClick={() => void send({ action: "challenge" })}>
            {pending === "challenge" ? "Sending code…" : "Send email code"}
          </button>
          <a className={accountTextButton} href={`${endpoint}?open=app`}>Open in Memora app</a>
        </div>
      </>}
      {screen.state === "code" && <>
        <p className="mt-4 wrap-anywhere text-sm">The code was sent to {screen.maskedEmail}.</p>
        {codeExpired ? <p className="mt-3 text-sm" role="status">This code has expired. Send a new code to continue.</p> : (
          <form method="post" className="mt-5 grid gap-4" onSubmit={(event) => submit(event, "redeem")}>
            <AccountField name="otp" label="Six-digit email code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"
              minLength={6} maxLength={6} required disabled={pending !== null} />
            <button type="submit" className={`${accountPrimaryButton} justify-self-start`} disabled={pending !== null}>
              {pending === "redeem" ? "Verifying…" : "Verify code"}
            </button>
          </form>
        )}
        <button type="button" className={`${accountTextButton} mt-5`} disabled={!canResend || pending !== null} onClick={() => void send({ action: "challenge" })}>
          {pending === "challenge" ? "Sending code…" : "Send a new code"}
        </button>
        {!canResend && <p className="mt-2 text-sm text-shop-muted">You can request another code shortly.</p>}
      </>}
      {screen.state === "locked" && <>
        <p className="mt-4 text-sm">Enter the Memory PIN shared with you by its owner.</p>
        <form method="post" className="mt-5 grid gap-4" onSubmit={(event) => submit(event, "unlock")}>
          <AccountField name="pin" label="Memory PIN" type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]{4,6}"
            minLength={4} maxLength={6} required disabled={pending !== null} />
          <button type="submit" className={`${accountPrimaryButton} justify-self-start`} disabled={pending !== null}>
            {pending === "unlock" ? "Unlocking…" : "Unlock memory"}
          </button>
        </form>
      </>}
      {["verified", "concealed", "expired", "content-changed"].includes(screen.state) && <>
        {screen.state === "verified" && !notice && <p className="mt-4 text-sm" role="status">This browser has a verified Memory session.</p>}
        {screen.state === "expired" && <p className="mt-4 text-sm" role="status">This view expired. Open the memory again to check access.</p>}
        {screen.state === "content-changed" && <p className="mt-4 text-sm" role="status">Access or content changed. Open the memory again to check for updates.</p>}
        <button type="button" className={`${accountPrimaryButton} mt-5`} disabled={pending !== null} onClick={() => void send("view")}>
          Show memory
        </button>
      </>}
      {screen.state === "revealing" && <div role="status" className="mt-5 grid gap-3">
        <span className="text-sm">Opening your memory…</span>
        <div className="grid min-w-0" style={{ minHeight: screen.contentHeight }}>
          <Skeleton className="h-full w-full rounded-lg" />
        </div>
      </div>}
      {screen.state === "ready" && (
        <section ref={notes} tabIndex={-1} className={`mt-5 min-w-0 scroll-mt-4 rounded-2xl p-4 ${revealed ? lens.reveal : ""}`} aria-label="Shared memory contents"
          style={screen.template ? { backgroundColor: screen.template.theme.backgroundColor,
            color: screen.template.theme.textColor, border: `1px solid ${screen.template.theme.primaryColor}` } : undefined}>
          {screen.arScan
            ? <MemoryArScanner key={screen.arScan.view} scan={screen.arScan} onReveal={(view) => void send("view", view)}
              onReopen={(view) => void send("view", view, true)} />
            : <p className="mb-3 text-sm">Scanning is unavailable for this memory.</p>}
          {screen.poster && posterLayout && <div ref={poster} tabIndex={-1} role="region" aria-label="Memory poster"
            className="mx-auto mb-5 max-w-lg scroll-mt-4 overflow-hidden rounded-md border border-current/15">
            <MemoryPoster layout={posterLayout} data={screen.poster} access={screen.photos && {
              endpoint, header: "X-Memory-Photo-View", view: screen.photos.view, expiresAt: screen.expiresAt,
            }} signature={screen.template?.signatureVisible === true ? screen.signature : undefined}
              signatureAccess={screen.signature && {
                endpoint, header: "X-Memory-Photo-View", view: screen.signature.view, expiresAt: screen.expiresAt,
              }} />
            {screen.notes.filter(({ id }) => inPoster.has(id)).map(({ id, title, text }) => <div key={id} className="sr-only">
              {title && <p>{title}</p>}<p>{text}</p>
            </div>)}
            {screen.photos?.items.filter(({ id }) => photoInPoster.has(id)).map(({ id, title }) =>
              <p key={id} className="sr-only">{title || "Photo in the poster"}</p>)}
          </div>}
          {extraNotes.length > 0 && <ul className="grid gap-3">
            {extraNotes.map(({ id, title, text }) => <li key={id} className="min-w-0 rounded-2xl border border-current/15 p-4">
              {title && <h2 className="font-serif text-2xl wrap-anywhere">{title}</h2>}
              <p className={`${title ? "mt-2 " : ""}text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere`}>{text}</p>
            </li>)}
          </ul>}
          {screen.photos && Boolean(extraPhotos?.length) && <MemoryPhotos key={screen.photos.view}
            gallery={{ ...screen.photos, items: extraPhotos ?? [] }} expiresAt={screen.expiresAt}
            onAccessChanged={() => conceal("content-changed")} />}
          {Boolean(screen.media?.length) && <MemoryMedia key={screen.expiresAt} items={screen.media ?? []} expiresAt={screen.expiresAt} />}
          {!posterLayout && !screen.notes.length && !extraPhotos?.length && !screen.media?.length && <p className="text-sm">This memory has no viewable content.</p>}
          <p className="mt-4 text-sm text-shop-muted">Visible until <time dateTime={new Date(screen.expiresAt).toISOString()}>{expiryFormat.format(screen.expiresAt)}</time> (Vietnam time).</p>
          <button type="button" className={`${accountTextButton} mt-4`} onClick={() => conceal()}>
            Hide memory
          </button>
        </section>
      )}
      {inviting && <button type="button" className={`${accountTextButton} mt-5 block`} disabled={pending !== null}
        onClick={() => void send({ action: "dismiss-invitation" })}>
        {pending === "dismiss-invitation" ? "Dismissing invitation…" : "Dismiss this invitation"}
      </button>}
      {canEnd && <button type="button" className={`${accountTextButton} mt-5 block`} disabled={pending !== null} onClick={() => void send("end")}>
        {pending === "end" ? "Ending access…" : screen.state === "end-failed" ? "Retry ending access" : "End access on this browser"}
      </button>}
    </section>
  );
}
