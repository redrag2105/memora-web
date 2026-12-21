"use client";

import { useEffect, useRef, useState } from "react";
import type { DemoChoice, SignatureDemo } from "@/lib/catalog/signature-demo";
import type { StudioEngravingPreview } from "@/lib/catalog/studio-engraving";
import { useDirtyNavigation, type LeaveIntent } from "@/components/ui/use-dirty-navigation";

export type SignatureAtelierEntry = {
  choice: DemoChoice;
  style?: string;
  demo?: SignatureDemo;
  getEntry?: (service: DemoChoice["service"]) => SignatureAtelierEntry | undefined;
  commit: (choice: DemoChoice, style?: string) => void;
};

type Intent = { type: "close" | "purchase" } | { type: "switch"; entry: SignatureAtelierEntry } |
  { type: "leave"; proceed: () => void };

export function useSignatureAtelier(onDiscardNavigation?: (intent: LeaveIntent) => void) {
  const [session, setSession] = useState<{ id: number; entry: SignatureAtelierEntry }>();
  const [leaving, setLeaving] = useState(false);
  const [intent, setIntent] = useState<Intent>();
  const [feedback, setFeedback] = useState<{ sessionId: number; dirty: boolean; preview?: StudioEngravingPreview; focus?: string }>();
  const serial = useRef(0);
  const trigger = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const exitTimer = useRef<number>(undefined);
  const returnFrame = useRef<number>(undefined);
  const active = Boolean(session && !leaving);
  const currentFeedback = active && feedback?.sessionId === session?.id ? feedback : undefined;
  useDirtyNavigation({
    dirty: Boolean(currentFeedback?.dirty),
    unload: Boolean(currentFeedback?.dirty),
    storefront: true,
    onLeave: (target) => setIntent({ type: "leave", proceed: () => {
      if (onDiscardNavigation) onDiscardNavigation(target);
      else void target.proceed();
    } }),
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

  return {
    active, session, leaving, intent, heading, dirty: Boolean(currentFeedback?.dirty), preview: currentFeedback?.preview, focus: currentFeedback?.focus,
    open, close, request, discard, allowPurchase, keepEditing: () => setIntent(undefined), feedback: setFeedback,
  };
}

export type SignatureAtelierController = ReturnType<typeof useSignatureAtelier>;
