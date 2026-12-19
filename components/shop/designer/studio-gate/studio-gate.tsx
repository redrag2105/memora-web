"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { ArrowUpRight, PencilLine } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActionMedallion } from "@/components/ui/action-medallion";
import { buttonVariants } from "@/components/ui/button";
import { originalDesignEntryPath } from "@/components/ui/design-from-scratch-link";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { reducedMotionQuery } from "@/lib/motion";
import { GatewayDrafts } from "./gateway-drafts";
import { useGatewayPassage, type PortalIndex } from "./use-gateway-passage";
import styles from "./studio-gate.module.css";

const Scene = dynamic(() => import("./gateway-scene").then(({ GatewayScene }) => GatewayScene), { ssr: false });

const portals = [
  { id: 0, title: "Start with a MEMORA design", description: "Choose a ring you love and personalize its details.",
    label: "Explore collections", href: "/collection", icon: ArrowUpRight },
  { id: 1, title: "Start with your imagination", description: "Create an entirely new ring, without starting from an existing design.",
    label: "Design an original ring", href: originalDesignEntryPath, icon: PencilLine },
] as const;

export function StudioGate() {
  const stage = useRef<HTMLDivElement>(null);
  const [spatial, setSpatial] = useState(false);
  const [canvas, setCanvas] = useState<"loading" | "ready" | "failed">("loading");
  const [hovered, setHovered] = useState<PortalIndex>();
  const [focused, setFocused] = useState<PortalIndex>();
  const ready = spatial && canvas === "ready";
  const { passage, phase, open } = useGatewayPassage(ready);
  const active = passage?.portal ?? hovered ?? focused;
  const pending = phase !== "idle";
  const recovery = useRef<HTMLButtonElement>(null);
  const markReady = useCallback(() => setCanvas("ready"), []);
  const markFailed = useCallback(() => setCanvas("failed"), []);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const motion = matchMedia(reducedMotionQuery);
    const desktop = matchMedia("(min-width: 900px) and (pointer: fine)");
    let seen = false;
    const update = () => {
      const allowed = seen && desktop.matches && !motion.matches &&
        !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      setSpatial(allowed);
      if (!allowed) setCanvas((current) => current === "failed" ? current : "loading");
    };
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { seen = true; observer.disconnect(); update(); } });
    observer.observe(element);
    motion.addEventListener("change", update);
    desktop.addEventListener("change", update);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", update);
      desktop.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    if (phase === "recovery") recovery.current?.focus({ preventScroll: true });
  }, [phase]);

  return <main className={styles.page} data-studio-gate data-phase={phase} data-passage={Boolean(passage)}>
    <header className={styles.heading}>
      <h1>Where imagination <em>takes form.</em></h1>
      <p>How would you like to begin?</p>
    </header>
    <div className={styles.exhibition}>
      <div ref={stage} className={styles.stage} aria-hidden="true" data-gateway-stage data-live={ready}
        onPointerMove={(event) => {
          if (!ready || event.pointerType !== "mouse" || passage) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const x = (event.clientX - bounds.left) / bounds.width;
          setHovered(x > .12 && x < .43 ? 0 : x > .57 && x < .88 ? 1 : undefined);
        }} onPointerLeave={() => setHovered(undefined)}>
        <Image alt="" src="/showcase/atelier/ivory-gateway.webp" fill sizes="(min-width: 1450px) 1440px, 100vw" priority className={styles.still} />
        {spatial && canvas !== "failed" && <div className={styles.scene}>
          <RingCanvasErrorBoundary fallback={null} onError={markFailed}>
            <Scene active={active} passage={passage} onReady={markReady} onFailure={markFailed} />
          </RingCanvasErrorBoundary>
        </div>}
      </div>
      <div className={styles.paths}>
        {portals.map(({ id, title, description, label, href, icon }) => <section key={id} aria-labelledby={`gateway-portal-${id}`} className={styles.path}
          data-portal={id} data-active={active === id} onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(id); }} onPointerLeave={() => setHovered(undefined)}>
          <h2 id={`gateway-portal-${id}`}>{title}</h2>
          <p>{description}</p>
          <StorefrontLink href={href} prefetch={id === 1 ? false : undefined} aria-disabled={pending || undefined}
            onFocus={() => setFocused(id)} onBlur={() => setFocused(undefined)} onNavigate={(event) => open(event, id, href)}
            className={buttonVariants({ variant: id === 0 ? "sculptural-porcelain" : "sculptural-creative", size: "sculptural", className: styles.action })}>
            <span>{label}</span><ActionMedallion icon={icon} tone={id === 0 ? "navy" : "champagne"} />
          </StorefrontLink>
        </section>)}
      </div>
      <div role="status" className={phase === "recovery" ? styles.draftError : "sr-only"}>
        {phase === "recovery" ? <>This page is taking longer than expected. <button ref={recovery} type="button" onClick={() => window.location.reload()}>Reload the Studio entrance</button>.</>
          : pending ? `Opening ${passage?.portal === 0 ? "the collections" : passage ? "Original Design" : "your selection"}…` : ""}
      </div>
    </div>
    <GatewayDrafts />
    <div className={styles.threshold} aria-hidden="true" />
  </main>;
}
