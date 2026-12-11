"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, LockKeyhole, PencilLine, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { accountClient } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import type { MemoryCard } from "@/lib/memory-cards";
import { memoryLayout, memoryPosterView, memoryPosterViewHeader, type ReadyMemoryPoster } from "@/lib/memory-kit";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { MemoryArScanner } from "./memory-ar-scanner";
import { MemoryLensEntry } from "./memory-lens-view";
import { MemoryPoster } from "./memory-poster";
import { MemoryVinyl, useMemoryExperience } from "./memory-owner-experience";
import styles from "./memory-showcase.module.css";

const endpoint = "/api/account/memory/poster";
type PosterState = ReadyMemoryPoster | { state: "loading" | "locked" | "signed-out" | "error" | "empty" };
const scanMessages = {
  missing: "The scan target hasn’t been added to this ring yet.",
  pending: "The scan target is still getting ready.",
  unavailable: "WebAR couldn’t verify the scan target. Try checking again.",
};

export function MemoryShowcase({ card, orderId, backHref, backLabel, editHref, settingsHref }: {
  card: MemoryCard; orderId?: string; backHref: string; backLabel: string; editHref?: string; settingsHref: string;
}) {
  const [view, setView] = useState<PosterState>({ state: "loading" });
  const [pin, setPin] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const query = new URLSearchParams({ card: card.id, ...(orderId && { order: orderId }) }).toString();
  const current = view.state === "ready" ? view : undefined;
  const hasTemplate = Boolean(memoryLayout(card.template));
  const layout = memoryLayout(current?.template ?? card.template);
  const media = useMemoryExperience(card.id, orderId, current?.view);
  const title = current?.poster.text.title?.trim() || current?.template.name || "Your Memory";

  const load = useCallback(async (pin?: string) => {
    controller.current?.abort();
    const active = new AbortController();
    controller.current = active;
    setPending(true);
    setError("");
    const request = () => fetch(`${endpoint}?${query}`, {
      credentials: "same-origin", cache: "no-store", redirect: "error",
      signal: AbortSignal.any([active.signal, AbortSignal.timeout(30_000)]),
      ...(pin && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }) }),
    });
    try {
      let response = await request();
      if (!pin && response.status === 401 && (await accountClient.recoverSession()).state === "signed-in") response = await request();
      const payload: unknown = await response.json().catch(() => undefined);
      active.signal.throwIfAborted();
      if (response.ok) { setView(memoryPosterView.parse(payload)); setPin(""); }
      else if (response.status === 401 && !pin) setView({ state: "signed-out" });
      else if (response.status === 401) {
        const session = await accountClient.recoverSession();
        if (session.state !== "signed-in") setView({ state: "signed-out" });
        else setError("Check the PIN and try unlocking this Memory again.");
      }
      else if (pin && (response.status === 422 || response.status === 403 || response.status === 429)) {
        setError(response.status === 429 ? "Wait before trying another PIN." : "That PIN couldn’t open this Memory.");
      } else setView({ state: "error" });
    } catch {
      if (!active.signal.aborted) {
        if (pin) setError("This Memory could not be unlocked. Try again.");
        else setView({ state: "error" });
      }
    } finally {
      if (!active.signal.aborted) setPending(false);
      if (controller.current === active) controller.current = null;
    }
  }, [query]);

  useEffect(() => {
    const task = window.setTimeout(() => {
      if (card.isLocked) setView({ state: "locked" });
      else if (!hasTemplate) setView({ state: "empty" });
      else void load();
    }, 0);
    return () => { window.clearTimeout(task); controller.current?.abort(); };
  }, [card.isLocked, hasTemplate, load]);

  useEffect(() => {
    if (window.location.hash === "#memory-experience") {
      gallery.current?.scrollIntoView({ behavior: prefersReducedMotion() ? "instant" : "smooth" });
    }
  }, []);

  useEffect(() => {
    if (!current) return;
    const task = window.setTimeout(() => {
      if (card.hasPin) setView({ state: "locked" });
      else void load();
    }, Math.max(current.expiresAt - Date.now() + 25, 0));
    return () => window.clearTimeout(task);
  }, [card.hasPin, current, load]);

  const hasPoster = current && layout && (Object.values(current.poster.text).some((entry) => entry.trim()) ||
    Object.keys(current.poster.photos).length > 0 || current.signature);
  const paperRatio = layout ? `${layout.canvas.width} / ${layout.canvas.height}` : "3 / 4";
  const signInHref = accountSignInHref(`/account/memory?${query}`);
  const scanUnavailable = media.media?.scanUnavailable ?? (media.unavailable ? "unavailable" : "missing");

  function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void load(pin);
  }

  return <div ref={gallery} id="memory-experience" className={styles.showcase}>
    <header className={styles.toolbar}>
      <StorefrontLink className={styles.toolbarLink} href={backHref}><ArrowLeft size={16} aria-hidden /> {backLabel}</StorefrontLink>
      <div className={styles.toolbarActions}>
        {editHref && <StorefrontLink className={styles.toolbarLink} href={editHref}><PencilLine size={16} aria-hidden /> Edit poster</StorefrontLink>}
        <StorefrontLink className={styles.toolbarLink} href={settingsHref}><SlidersHorizontal size={16} aria-hidden /> Card settings</StorefrontLink>
      </div>
    </header>
    <h1 className="sr-only">{title}</h1>
    {view.state === "loading" && <MemoryLensEntry checking />}
    {view.state === "locked" && <MemoryLensEntry message="Unlock your Memory below to check WebAR." />}
    {current && (media.media?.scan ?
      <MemoryArScanner key={media.media.scan.view} scan={media.media.scan} endpoint={media.endpoint} onReopen={() => void media.read()} /> :
      !media.checking && (media.media || media.unavailable) ?
        <MemoryLensEntry message={scanMessages[scanUnavailable]} onRetry={() => void media.read()} /> :
        <MemoryLensEntry checking />)}
    <div className={styles.gallery} aria-busy={view.state === "loading"}>
      {hasPoster && <figure className={styles.display}>
        <div className={styles.paper} style={{ aspectRatio: paperRatio }}>
          <MemoryPoster layout={layout} data={current.poster} signature={current.signature} hideSignatureFallback
            access={{ endpoint, query: Object.fromEntries(new URLSearchParams(query)), header: memoryPosterViewHeader,
              view: current.view, expiresAt: current.expiresAt }} />
        </div>
        <figcaption className="sr-only">{[current.poster.text.recipientName, current.poster.text.message].filter(Boolean).join(" — ") || current.template.name}</figcaption>
        {media.media?.audio && <div className={styles.recordMount}><MemoryVinyl endpoint={media.endpoint} view={media.media.view} renew={media.read} /></div>}
      </figure>}
      {view.state === "loading" && <div className={styles.paper} style={{ aspectRatio: paperRatio }} data-loading-region aria-label="Loading saved poster">
        <span role="status" className="sr-only">Loading saved poster…</span>
        <Skeleton className="block size-full rounded-none" tone="inverse" />
      </div>}
      {view.state === "locked" && <div className={styles.notice}>
        <LockKeyhole aria-hidden size={23} />
        <h2>Unlock your Memory</h2>
        {card.isLocked ? <p>This card is temporarily locked. Open Card settings to check access.</p> :
          <form className="grid justify-items-start gap-3" onSubmit={unlock}>
            <label className="grid gap-2 text-sm">Memory PIN
              <input type="password" autoComplete="off" required inputMode="numeric" pattern="[0-9]{4,6}" maxLength={6}
                className={styles.pin} value={pin} onChange={(event) => setPin(event.currentTarget.value)} />
            </label>
            <Button type="submit" size="customer" variant="customer-secondary" pending={pending}>Unlock Memory</Button>
            {error && <p role="alert">{error}</p>}
          </form>}
      </div>}
      {view.state === "signed-out" && <div className={styles.notice}>
        <h2>Sign in to view this Memory</h2>
        <Button asChild size="customer" variant="customer-secondary"><StorefrontLink href={signInHref}>Sign in</StorefrontLink></Button>
      </div>}
      {view.state === "error" && <div className={styles.notice}>
        <h2>Your Memory could not be opened</h2>
        <Button type="button" size="customer" variant="customer-secondary" pending={pending} onClick={() => void load()}>Try again</Button>
      </div>}
      {(view.state === "empty" || (current && !hasPoster)) && <div className={styles.notice}>
        <h2>Your poster is ready to design</h2>
        {editHref && <Button asChild variant="customer-secondary" size="customer"><StorefrontLink href={editHref}>Design poster</StorefrontLink></Button>}
      </div>}
    </div>
  </div>;
}
