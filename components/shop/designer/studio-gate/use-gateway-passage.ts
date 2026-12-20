import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { usePendingStorefrontRoute, useStorefrontNavigation } from "@/components/page-transition-layer";
import { reducedMotionQuery } from "@/lib/motion";
import type { GatewayPortal } from "./gateway-portals";

type Phase = "idle" | "preparing" | "playing" | "handoff" | "recovery";
type Connection = { saveData?: boolean; effectiveType?: string };
const readinessWindow = 1250;
const recoveryDelay = 8000;
const portraitLayout = "(max-aspect-ratio: 5/4)";
const watchedKey = (portal: GatewayPortal) => `memora:gateway-passage:directional:${portal.id}`;

function canPlayPassage(portal: GatewayPortal) {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  if (document.hidden || matchMedia(reducedMotionQuery).matches || matchMedia(portraitLayout).matches ||
      connection?.saveData || /^(slow-)?2g$/.test(connection?.effectiveType ?? "")) return false;
  try { return !sessionStorage.getItem(watchedKey(portal)); } catch { return true; }
}

export function useGatewayPassage() {
  const router = useRouter();
  const navigate = useStorefrontNavigation();
  const pendingRoute = usePendingStorefrontRoute();
  const [phase, setPhase] = useState<Phase>("idle");
  const [portal, setPortal] = useState<GatewayPortal>();
  const [media, setMedia] = useState<GatewayPortal>();
  const video = useRef<HTMLVideoElement>(null);
  const selected = useRef<GatewayPortal>(null);
  const issued = useRef(false);
  const recoveryTimer = useRef(0);
  const prefetched = useRef(false);

  const reset = useCallback((restoreFocus = false) => {
    const previous = selected.current;
    clearTimeout(recoveryTimer.current);
    video.current?.pause();
    selected.current = null;
    issued.current = false;
    setPortal(undefined);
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
    if (completed) {
      try { sessionStorage.setItem(watchedKey(destination), "1"); } catch { /* Playback works without storage. */ }
    } else {
      setMedia(undefined);
    }
    setPhase("handoff");
    if (!navigate) {
      location.assign(destination.href);
      return;
    }
    navigate(destination.href, { focusContent: true, feedbackTimeout: recoveryDelay,
      presentation: { kind: "ivory-gateway", finalFrame: completed ? destination.finalFrame : undefined } });
    recoveryTimer.current = window.setTimeout(() => setPhase("recovery"), recoveryDelay);
  }, [navigate]);

  useEffect(() => {
    const restore = () => reset();
    const restorePage = (event: PageTransitionEvent) => { if (event.persisted) reset(); };
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape" && selected.current && !issued.current) reset(true);
    };
    window.addEventListener("keydown", cancel);
    window.addEventListener("popstate", restore);
    window.addEventListener("pageshow", restorePage);
    return () => {
      clearTimeout(recoveryTimer.current);
      window.removeEventListener("keydown", cancel);
      window.removeEventListener("popstate", restore);
      window.removeEventListener("pageshow", restorePage);
    };
  }, [reset]);

  useEffect(() => {
    if (!pendingRoute || !media || issued.current) return;
    const timer = window.setTimeout(reset, 0);
    return () => clearTimeout(timer);
  }, [pendingRoute, media, reset]);

  useEffect(() => {
    const element = video.current;
    if (!element || !media) return;
    let frame = 0;
    let watchdog = 0;
    let visible = false;
    let running = true;
    const deadline = window.setTimeout(fail, readinessWindow);
    const reduced = matchMedia(reducedMotionQuery);
    const portrait = matchMedia(portraitLayout);

    function fail() { if (running) finish(); }
    function end() { if (running) finish(visible); }
    function showFrame() {
      if (!running || issued.current || visible) return;
      visible = true;
      clearTimeout(deadline);
      setPhase("playing");
      watchdog = window.setTimeout(fail, 7000);
    }
    function start() {
      if (!element || !running || issued.current || frame) return;
      if (typeof element.requestVideoFrameCallback === "function") {
        frame = element.requestVideoFrameCallback(showFrame);
      }
      void element.play().then(() => {
        if (!frame && running) frame = requestAnimationFrame(showFrame);
      }).catch(fail);
    }
    function adapt() { if (reduced.matches || portrait.matches || document.hidden) fail(); }

    element.addEventListener("loadeddata", start);
    element.addEventListener("error", fail);
    element.addEventListener("ended", end);
    reduced.addEventListener("change", adapt);
    portrait.addEventListener("change", adapt);
    document.addEventListener("visibilitychange", adapt);
    if (element.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) start();
    if (element.error) fail();
    return () => {
      running = false;
      clearTimeout(deadline);
      clearTimeout(watchdog);
      if (typeof element.cancelVideoFrameCallback === "function") element.cancelVideoFrameCallback(frame);
      else cancelAnimationFrame(frame);
      element.removeEventListener("loadeddata", start);
      element.removeEventListener("error", fail);
      element.removeEventListener("ended", end);
      reduced.removeEventListener("change", adapt);
      portrait.removeEventListener("change", adapt);
      document.removeEventListener("visibilitychange", adapt);
      element.pause();
    };
  }, [media, finish]);

  function warm(destination: GatewayPortal) {
    // The original-design entry allocates an ID on GET. Only warm the catalog.
    if (!destination.prefetch || prefetched.current) return;
    prefetched.current = true;
    router.prefetch(destination.href);
  }

  function open(event: { preventDefault: () => void }, destination: GatewayPortal) {
    if (!navigate) return;
    event.preventDefault();
    if (selected.current) return;
    selected.current = destination;
    setPortal(destination);
    warm(destination);
    if (!canPlayPassage(destination)) {
      finish();
      return;
    }
    setMedia(destination);
    setPhase("preparing");
  }

  return { phase, portal, media, video, open, warm, skip: () => finish() };
}
