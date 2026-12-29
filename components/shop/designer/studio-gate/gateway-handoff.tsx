"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { reducedMotionQuery } from "@/lib/motion";
import styles from "./studio-gate.module.css";

const revealDeadline = 950;
const animationFallback = 1300;

export function GatewayHandoff({ passageId, frame, pathname, origin, target, coverReady, onFinished }: {
  passageId: number; frame: string; pathname: string; origin: string; target: string; coverReady: boolean; onFinished: (id: number) => void;
}) {
  const [phase, setPhase] = useState<"holding" | "revealing" | "finished">("holding");
  const arrived = pathname !== origin;
  const gallery = target === "/collection";

  useEffect(() => {
    if ((!arrived && !coverReady) || phase !== "holding") return;
    const content = document.getElementById("storefront-content");
    const selector = gallery ? "[data-collection-cabinet]"
      : pathname === "/profile" ? "#memora-account-title, [data-account-workspace]:not([aria-busy='true'])"
      : '[data-luminous-atelier][data-design-origin="CREATE_FROM_SCRATCH"]:not([data-catalog-loading])';
    const motion = matchMedia(reducedMotionQuery);
    let frame = 0;
    let queued = false;

    function reveal() {
      setPhase((current) => current === "holding" ? motion.matches ? "finished" : "revealing" : current);
    }
    function ready() {
      const shell = gallery ? "[data-collection-arrival]" : "[data-luminous-atelier]";
      if (queued || !coverReady && !content?.querySelector(`${selector}, ${shell}, [data-route-loading], [data-storefront-route-error]`)) return;
      queued = true;
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(reveal); });
    }
    const observer = new MutationObserver(ready);
    if (content) observer.observe(content, { subtree: true, childList: true, attributes: true,
      attributeFilter: ["aria-busy", "data-catalog-loading", "data-design-origin"] });
    const deadline = window.setTimeout(reveal, revealDeadline);
    motion.addEventListener("change", reveal);
    ready();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(deadline);
      motion.removeEventListener("change", reveal);
    };
  }, [arrived, coverReady, gallery, pathname, phase]);

  useEffect(() => {
    if (phase !== "revealing") return;
    const motion = matchMedia(reducedMotionQuery);
    const finish = () => setPhase("finished");
    const timer = window.setTimeout(finish, motion.matches ? 0 : animationFallback);
    const onPreference = () => { if (motion.matches) finish(); };
    motion.addEventListener("change", onPreference);
    return () => { clearTimeout(timer); motion.removeEventListener("change", onPreference); };
  }, [phase]);

  useEffect(() => {
    if (phase === "finished") onFinished(passageId);
  }, [phase, onFinished, passageId]);

  if (phase === "finished") return null;
  return <div className={styles.handoff} aria-hidden="true" data-gateway-handoff
    data-arrived={arrived} data-side={gallery ? "gallery" : "atelier"} data-exiting={phase === "revealing"}
    onAnimationEnd={(event) => { if (event.target === event.currentTarget) setPhase("finished"); }}>
    <div className={styles.handoffPhoto}>
      <div className={styles.stage}>
        <Image alt="" src={frame} width={1920} height={1080} unoptimized loading="eager" decoding="sync" className={styles.media} />
      </div>
    </div>
  </div>;
}
