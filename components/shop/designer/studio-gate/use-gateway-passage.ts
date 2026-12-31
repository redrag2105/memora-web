"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePendingStorefrontRoute, useStorefrontNavigation } from "@/components/page-transition-layer";
import { reducedMotionQuery } from "@/lib/motion";
import { newOriginalDesignPath, originalDesignEntryPath } from "@/components/ui/design-from-scratch-link";
import type { GatewayPortal } from "./gateway-portals";

type Phase = "idle" | "preparing" | "playing" | "handoff" | "recovery";
type Connection = { saveData?: boolean; effectiveType?: string };
const collectionPassageSeconds = 3;
const mediaDeadline = 1500;
const recoveryDelay = 8000;

function canPlayPassage() {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  return !document.hidden && !matchMedia(reducedMotionQuery).matches && !connection?.saveData &&
    !/^(slow-)?2g$/.test(connection?.effectiveType ?? "");
}

export function useGatewayPassage() {
  const navigate = useStorefrontNavigation();
  const pendingRoute = usePendingStorefrontRoute();
  const [phase, setPhase] = useState<Phase>("idle");
  const [portal, setPortal] = useState<GatewayPortal>();
  const [media, setMedia] = useState<GatewayPortal>();
  const video = useRef<HTMLVideoElement>(null);
  const selected = useRef<GatewayPortal>(null);
  const issued = useRef(false);
  const [recoveryHref, setRecoveryHref] = useState<string>();
  const recoveryTimer = useRef(0);

  const reset = useCallback((restoreFocus = false) => {
    const previous = selected.current;
    clearTimeout(recoveryTimer.current);
    video.current?.pause();
    selected.current = null;
    issued.current = false;
    setPortal(undefined);
    setRecoveryHref(undefined);
    setMedia(undefined);
    setPhase("idle");
    if (restoreFocus && previous) {
      requestAnimationFrame(() => document.getElementById(`gateway-portal-${previous.id}`)?.focus({ preventScroll: true }));
    }
  }, []);

  const finish = useCallback((completed = false) => {
    const destination = selected.current;
    if (!destination || issued.current) return;
    issued.current = true;
    video.current?.pause();
    if (!completed) setMedia(undefined);
    setPhase("handoff");
    const href = destination.href === originalDesignEntryPath ? newOriginalDesignPath() : destination.href;
    setRecoveryHref(href);
    // Collection owns its entrance curtain, including the wait for the cabinet to be ready.
    navigate?.(href, { focusContent: true, feedbackTimeout: recoveryDelay,
      presentation: destination.href === originalDesignEntryPath
        ? { kind: "ivory-gateway", finalFrame: completed ? destination.finalFrame : undefined }
        : undefined });
    recoveryTimer.current = window.setTimeout(() => setPhase("recovery"), recoveryDelay);
  }, [navigate]);

  useEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && selected.current && !issued.current) reset(true);
    }, { signal });
    window.addEventListener("popstate", () => reset(), { signal });
    window.addEventListener("pageshow", (event) => { if (event.persisted) reset(); }, { signal });
    return () => { clearTimeout(recoveryTimer.current); listeners.abort(); };
  }, [reset]);

  useEffect(() => {
    if (!pendingRoute || !media || issued.current) return;
    const timer = window.setTimeout(reset, 0);
    return () => clearTimeout(timer);
  }, [pendingRoute, media, reset]);

  useEffect(() => {
    const element = video.current;
    if (!element || !media || !portal) return;
    const listeners = new AbortController();
    const { signal } = listeners;
    const preference = matchMedia(reducedMotionQuery);
    let watchdog = 0;
    let playing = false;
    let started = false;
    const fail = () => { if (!signal.aborted) finish(); };
    // Allow a cold decoder to prepare the first frame. Skip remains available throughout.
    const deadline = window.setTimeout(fail, 2400);
    let lastTime = 0;
    function watchProgress() {
      if (!element || issued.current || signal.aborted) return;
      if (element.ended) return finish(true);
      if (element.currentTime <= lastTime) return fail();
      lastTime = element.currentTime;
      watchdog = window.setTimeout(watchProgress, mediaDeadline);
    }
    function start() {
      if (!element || started || issued.current || !Number.isFinite(element.duration) || element.duration <= 0) return;
      started = true;
      // Atelier is mastered at 60 fps for the full three-second passage.
      if (portal?.href === "/collection") element.playbackRate = element.duration / collectionPassageSeconds;
      setPhase("playing");
      void element.play().then(() => {
        if (signal.aborted || issued.current) return;
        playing = true;
        clearTimeout(deadline);
        // Only a real end can hand off to the last still. A stalled decoder takes the direct route.
        watchdog = window.setTimeout(watchProgress, mediaDeadline);
      }).catch(fail);
    }
    element.addEventListener("canplay", start, { signal });
    // Source errors do not bubble. Let the browser try the desktop fallback first.
    element.addEventListener("error", (event) => {
      if (event.target === element || event.target === element.lastElementChild) fail();
    }, { capture: true, signal });
    element.addEventListener("ended", () => finish(playing), { signal });
    preference.addEventListener("change", fail, { signal });
    document.addEventListener("visibilitychange", () => { if (document.hidden) fail(); }, { signal });
    if (element.error || element.networkState === HTMLMediaElement.NETWORK_NO_SOURCE && element.readyState === 0 && element.currentSrc) fail();
    else if (element.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) start();
    return () => {
      listeners.abort();
      clearTimeout(deadline);
      clearTimeout(watchdog);
      element.pause();
    };
  }, [media, portal, finish]);

  function prepare(destination: GatewayPortal) {
    if (!selected.current && canPlayPassage()) setMedia(destination);
  }

  function open(event: { preventDefault: () => void }, destination: GatewayPortal) {
    if (!navigate) return;
    event.preventDefault();
    if (selected.current) return;
    selected.current = destination;
    setPortal(destination);
    if (!canPlayPassage()) {
      finish();
      return;
    }
    setMedia(destination);
    setPhase("preparing");
  }

  return { phase, portal, media, video, prepare, open, recoveryHref, skip: () => finish() };
}
