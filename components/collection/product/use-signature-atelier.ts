"use client";

import { useEffect, useRef, useState } from "react";
import { newDemoChoice, type DemoChoice, type SignatureDemo } from "@/lib/catalog/signature-demo";
import type { StudioEngravingPreview } from "@/lib/catalog/studio-engraving";
import { useDirtyNavigation } from "@/components/ui/use-dirty-navigation";

export type SignatureAtelierEntry = {
  choice: DemoChoice;
  style?: string;
  demo?: SignatureDemo;
  textForReview?: boolean;
  getEntry?: (service: DemoChoice["service"]) => SignatureAtelierEntry | undefined;
  commit: (choice: DemoChoice, style?: string) => void;
};

type Intent = { type: "close" | "purchase" } | { type: "switch"; entry: SignatureAtelierEntry } |
  { type: "leave"; proceed: () => void };

type PublishedChoice = { choice: DemoChoice; style?: string };
type PreviewHandoff = { scope: string; expiresAt: number; preview: PublishedChoice };
let pendingPreview: PreviewHandoff | undefined;
let pendingPreviewExpiry: ReturnType<typeof setTimeout> | undefined;

export function publishedPreviewScope(account: string | undefined, template: string, variant?: string) {
  return account && variant ? JSON.stringify([account, template, variant]) : undefined;
}

function takePreview(scope: string | undefined, service: DemoChoice["service"]) {
  if (!scope || pendingPreview?.scope !== scope || pendingPreview.expiresAt <= Date.now() || pendingPreview.preview.choice.service !== service) return;
  const { preview } = pendingPreview;
  pendingPreview = undefined;
  clearTimeout(pendingPreviewExpiry);
  return preview;
}

export function useSignatureAtelier({ studioOwnsNavigation = false } = {}) {
  const [session, setSession] = useState<{ id: number; entry: SignatureAtelierEntry }>();
  const [leaving, setLeaving] = useState(false);
  const [intent, setIntent] = useState<Intent>();
  const [feedback, setFeedback] = useState<{ sessionId: number; dirty: boolean; preview?: StudioEngravingPreview; focus?: string }>();
  const serial = useRef(0);
  const trigger = useRef<HTMLElement>(null);
  const [published, setPublished] = useState<ReadonlyMap<string, Partial<Record<DemoChoice["service"], PublishedChoice>>>>(() => new Map());
  const heading = useRef<HTMLHeadingElement>(null);
  const exitTimer = useRef<number>(undefined);
  const returnFrame = useRef<number>(undefined);
  const active = Boolean(session && !leaving);
  const currentFeedback = active && feedback?.sessionId === session?.id ? feedback : undefined;
  useDirtyNavigation({
    dirty: !studioOwnsNavigation && Boolean(currentFeedback?.dirty),
    unload: !studioOwnsNavigation && Boolean(currentFeedback?.dirty),
    storefront: true,
    onLeave: (target) => setIntent({ type: "leave", proceed: () => { void target.proceed(); } }),
  });
  useEffect(() => () => {
    window.clearTimeout(exitTimer.current);
    window.cancelAnimationFrame(returnFrame.current ?? 0);
  }, []);

  function show(entry: SignatureAtelierEntry) {
    window.clearTimeout(exitTimer.current);
    window.cancelAnimationFrame(returnFrame.current ?? 0);
    setLeaving(false);
    setIntent(undefined);
    setSession({ id: ++serial.current, entry });
  }
  function open(entry: SignatureAtelierEntry, button: HTMLElement) {
    trigger.current = button;
    show(entry);
  }
  function close(restoreFocus = true) {
    if (!active) return;
    setIntent(undefined);
    setLeaving(true);
    if (restoreFocus) returnFrame.current = window.requestAnimationFrame(() => {
      const button = trigger.current;
      if (!button?.isConnected) return;
      button.focus({ preventScroll: true });
      const panel = button.closest("[data-atelier-panel-body]");
      if (panel && panel.scrollHeight > panel.clientHeight && ["auto", "scroll"].includes(getComputedStyle(panel).overflowY)) return;
      const bounds = button.getBoundingClientRect();
      if (bounds.top < 82 || bounds.bottom > window.innerHeight - 48) button.scrollIntoView({ block: "center", behavior: "instant" });
    });
    exitTimer.current = window.setTimeout(() => {
      setSession(undefined);
      setFeedback(undefined);
      setLeaving(false);
    }, 285);
  }
  function request(next: Intent) {
    if (!active) return;
    if (currentFeedback?.dirty) { setIntent(next); return; }
    if (next.type === "switch") show(next.entry);
    else if (next.type === "leave") { close(false); next.proceed(); }
    else close();
  }
  function discard() {
    if (intent?.type === "switch") show(intent.entry);
    else if (intent?.type === "leave") { close(false); intent.proceed(); }
    else close();
  }
  function allowPurchase() {
    if (!active) return true;
    if (currentFeedback?.dirty) {
      setIntent({ type: "purchase" });
      heading.current?.focus();
      return false;
    }
    close(false);
    return true;
  }

  function openPublished(scope: string, service: "FINGERPRINT" | "SOUNDWAVE", style: string | undefined,
    button: HTMLElement, onStyle: (style: string) => void, options?: {
      handoffScope?: string; savedChoice?: DemoChoice; onPreference?: (choice: DemoChoice) => void;
    }) {
    const remember = (preview: PublishedChoice) => setPublished((current) => {
      const next = new Map(current);
      next.set(scope, { ...current.get(scope), [service]: preview });
      return next;
    });
    const existing = published.get(scope)?.[service];
    const transferred = existing ? undefined : takePreview(options?.handoffScope, service);
    if (transferred) remember(transferred);
    const preview = existing ?? transferred;
    open({
      choice: preview?.choice ?? options?.savedChoice ?? newDemoChoice(service),
      style: preview?.style ?? style,
      commit: (choice, nextStyle) => {
        remember({ choice, style: nextStyle });
        if (nextStyle) onStyle(nextStyle);
        options?.onPreference?.(choice);
      },
    }, button);
  }

  function publishedChoice(scope: string, service: "FINGERPRINT" | "SOUNDWAVE") {
    return published.get(scope)?.[service]?.choice;
  }

  function preparePublishedHandoff(scope: string, destination: string | undefined, service: "FINGERPRINT" | "SOUNDWAVE") {
    const preview = published.get(scope)?.[service];
    clearTimeout(pendingPreviewExpiry);
    pendingPreview = destination && preview ? { scope: destination, preview, expiresAt: Date.now() + 120_000 } : undefined;
    if (pendingPreview) pendingPreviewExpiry = setTimeout(() => { pendingPreview = undefined; }, 120_000);
  }

  return {
    active, session, leaving, intent, heading, dirty: Boolean(currentFeedback?.dirty), preview: currentFeedback?.preview, focus: currentFeedback?.focus,
    open, openPublished, publishedChoice, preparePublishedHandoff, close, request, discard, allowPurchase, keepEditing: () => setIntent(undefined), feedback: setFeedback,
  };
}

export type SignatureAtelierController = ReturnType<typeof useSignatureAtelier>;
