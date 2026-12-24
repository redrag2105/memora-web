"use client";

import { useEffect, useRef, useState } from "react";
import { conciergeGreeting, type CompanionMessage } from "@/lib/ui/concierge-context";

const preferenceKey = "memora.companion.tips";
const sessionKey = "memora.companion.greetings";
const policy = { delay: 4_000, cooldown: 90_000, limit: 3, minWidth: 768, minHeight: 640 } as const;
const conflicts = [
  "[data-concierge-block=true]", "[role=dialog][data-state=open]", "[role=alertdialog][data-state=open]", "dialog[open]",
  "[data-gateway-video][data-visible=true]", "[data-gateway-handoff]", "[data-storefront-cover=enter]",
  "[data-signature-atelier]", "[data-slot=popover-content][data-state=open]",
  "[data-route-loading]", "[data-catalog-loading]", "[data-sonner-toast][data-visible=true]", ":fullscreen",
].join(",");
const input = "input, select, textarea, [contenteditable=true]";

function safeToGreet() {
  return !document.hidden && window.innerWidth >= policy.minWidth && window.innerHeight >= policy.minHeight &&
    !document.activeElement?.matches(input) && !document.querySelector(conflicts);
}

function readSession(): Map<string, number> {
  try {
    const entries: unknown = JSON.parse(sessionStorage.getItem(sessionKey) ?? "[]");
    if (Array.isArray(entries)) return new Map(entries.filter((entry): entry is [string, number] =>
      Array.isArray(entry) && typeof entry[0] === "string" && typeof entry[1] === "number" && Number.isFinite(entry[1])));
  } catch { /* Storage can be disabled. */ }
  return new Map();
}

export function useCompanionGreeting(path: string, active: boolean) {
  const [tips, setTips] = useState<boolean>();
  const [shown, setShown] = useState<{ path: string; message: CompanionMessage }>();
  const seen = useRef<Map<string, number>>(new Map());
  const candidate = conciergeGreeting(path);

  useEffect(() => {
    seen.current = readSession();
    try { setTips(localStorage.getItem(preferenceKey) !== "off"); }
    catch { setTips(true); }
  }, []);
  useEffect(() => setShown(undefined), [path]);

  useEffect(() => {
    if (!active || !tips || !candidate || seen.current.has(candidate.id) || seen.current.size >= policy.limit) return;
    const message = candidate;
    if (Date.now() - Math.max(0, ...seen.current.values()) < policy.cooldown) return;
    let timer: number | undefined;
    let interrupted = false;
    const cancel = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
    };
    function schedule() {
      if (!safeToGreet()) {
        cancel();
        setShown((current) => current?.path === path ? undefined : current);
        return;
      }
      if (interrupted || timer !== undefined || seen.current.has(message.id)) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        if (!safeToGreet()) return;
        seen.current.set(message.id, Date.now());
        try { sessionStorage.setItem(sessionKey, JSON.stringify([...seen.current])); } catch { /* In-memory fallback. */ }
        setShown({ path, message });
      }, policy.delay);
    }
    function interact(event: Event) {
      if (event.target instanceof Element && event.target.closest("[data-concierge-surface]")) return;
      interrupted = true;
      cancel();
      setShown((current) => current?.path === path ? undefined : current);
    }
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true,
      attributeFilter: ["open", "data-state", "data-visible", "data-route-loading", "data-catalog-loading", "data-concierge-block",
        "data-storefront-cover", "data-signature-atelier"] });
    window.addEventListener("resize", schedule);
    window.addEventListener("pointerdown", interact);
    window.addEventListener("keydown", interact);
    window.addEventListener("scroll", interact, { passive: true });
    document.addEventListener("visibilitychange", schedule);
    document.addEventListener("fullscreenchange", schedule);
    schedule();
    return () => {
      cancel();
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pointerdown", interact);
      window.removeEventListener("keydown", interact);
      window.removeEventListener("scroll", interact);
      document.removeEventListener("visibilitychange", schedule);
      document.removeEventListener("fullscreenchange", schedule);
    };
  }, [active, candidate, path, tips]);

  function changeTips(enabled: boolean) {
    setTips(enabled);
    if (!enabled) setShown(undefined);
    try { localStorage.setItem(preferenceKey, enabled ? "on" : "off"); } catch { /* In-memory fallback. */ }
  }

  return {
    message: active && tips && shown?.path === path ? shown.message : undefined,
    dismiss: () => setShown(undefined),
    tips: tips ?? true,
    changeTips,
  };
}
