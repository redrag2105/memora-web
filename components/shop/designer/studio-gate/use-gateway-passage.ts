import { useEffect, useRef, useState } from "react";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import { motionTiming, reducedMotionQuery } from "@/lib/motion";

export type PortalIndex = 0 | 1;
export type Passage = { portal: PortalIndex; started: number };
export const passageDuration = motionTiming.cinematic + 40;
const recoveryDelay = 8000;

export function useGatewayPassage(ready: boolean) {
  const navigate = useStorefrontNavigation();
  const [passage, setPassage] = useState<Passage>();
  const [phase, setPhase] = useState<"idle" | "approach" | "crossing" | "navigating" | "recovery">("idle");
  const locked = useRef(false);
  const issued = useRef(false);
  const timers = useRef<number[]>([]);
  const trigger = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !locked.current || issued.current) return;
      timers.current.forEach(clearTimeout);
      timers.current = [];
      locked.current = false;
      setPassage(undefined);
      setPhase("idle");
      trigger.current?.focus({ preventScroll: true });
    };
    const restore = () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      locked.current = false;
      issued.current = false;
      setPassage(undefined);
      setPhase("idle");
    };
    window.addEventListener("keydown", cancel);
    window.addEventListener("popstate", restore);
    return () => {
      timers.current.forEach(clearTimeout);
      window.removeEventListener("keydown", cancel);
      window.removeEventListener("popstate", restore);
    };
  }, []);

  function open(event: { preventDefault: () => void }, portal: PortalIndex, href: string) {
    if (!navigate) return;
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    trigger.current = document.activeElement instanceof HTMLAnchorElement ? document.activeElement : null;
    const go = () => {
      issued.current = true;
      setPhase("navigating");
      navigate(href, { focusContent: true, feedbackTimeout: recoveryDelay, presentation: "ivory-gateway" });
      timers.current.push(window.setTimeout(() => {
        setPassage(undefined);
        setPhase("recovery");
      }, recoveryDelay + motionTiming.fast + 100));
    };
    if (!ready || window.matchMedia(reducedMotionQuery).matches || document.hidden) {
      go();
      return;
    }
    setPassage({ portal, started: performance.now() });
    setPhase("approach");
    timers.current.push(window.setTimeout(() => setPhase("crossing"), passageDuration - motionTiming.micro),
      window.setTimeout(go, passageDuration));
  }

  return { passage, phase, open };
}
