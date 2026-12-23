"use client";

import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, type PointerEvent } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useStorefrontChromeScreen } from "@/components/ui/storefront-chrome-state";
import { GatewayDrafts } from "./gateway-drafts";
import { gatewayLobby, gatewayPortals, type GatewayPortal } from "./gateway-portals";
import { useGatewayPassage } from "./use-gateway-passage";
import styles from "./studio-gate.module.css";

export function StudioGate() {
  const { phase, portal, media, video, open, warm, skip } = useGatewayPassage();
  const cursor = useRef<HTMLSpanElement>(null);
  const skipButton = useRef<HTMLButtonElement>(null);
  const recovery = useRef<HTMLAnchorElement>(null);
  const pending = phase !== "idle";
  useStorefrontChromeScreen(pending ? "gateway-passage" : undefined);
  const canSkip = phase === "preparing" || phase === "playing";

  useEffect(() => {
    if (canSkip) skipButton.current?.focus({ preventScroll: true });
    if (phase === "recovery") recovery.current?.focus({ preventScroll: true });
  }, [canSkip, phase]);

  function trackDoorway(event: PointerEvent, destination: GatewayPortal) {
    const marker = cursor.current;
    if (!marker || pending || event.pointerType !== "mouse") return;
    marker.style.setProperty("--cursor-x", `${event.clientX}px`);
    marker.style.setProperty("--cursor-y", `${event.clientY}px`);
    marker.dataset.portal = String(destination.id);
    marker.dataset.visible = "true";
  }

  return <main className={styles.page} data-studio-gate data-phase={phase}>
    <h1 className="sr-only">The House of MEMORA</h1>
    <div className={styles.stage} aria-hidden="true" data-gateway-stage>
      <Image alt="" src={gatewayLobby} width={1920} height={1080} unoptimized preload className={styles.media} />
      {media && <>
        <video ref={video} className={styles.media} src={media.video} preload="auto" muted playsInline
          data-gateway-video data-visible={phase === "playing" || phase === "handoff" || phase === "recovery"} />
        <Image alt="" src={media.finalFrame} width={1920} height={1080} unoptimized loading="eager" className="sr-only" />
      </>}
    </div>
    <div className={styles.utility} inert={pending}><GatewayDrafts disabled={pending} /></div>
    <div className={styles.portals} inert={pending}>
      {gatewayPortals.map((destination) => <StorefrontLink key={destination.id} id={`gateway-portal-${destination.id}`}
        data-portal={destination.id} className={styles.portal} aria-labelledby={`gateway-action-${destination.id} gateway-title-${destination.id}`}
        aria-describedby={`gateway-description-${destination.id}`} href={destination.href} prefetch={false}
        onFocus={() => warm(destination)} onPointerEnter={() => warm(destination)}
        onNavigate={(event) => open(event, destination)}>
        <span className={styles.opening} aria-hidden="true" data-doorway
          onPointerMove={(event) => trackDoorway(event, destination)}
          onPointerLeave={() => { if (cursor.current) cursor.current.dataset.visible = "false"; }} />
        <div className={styles.sign}>
          <h2 id={`gateway-title-${destination.id}`}>{destination.title}</h2>
          <span id={`gateway-description-${destination.id}`} className={styles.description}>{destination.description}</span>
          <span className={styles.action} id={`gateway-action-${destination.id}`}>
            {destination.label}<span className={styles.arrow} aria-hidden="true"><ArrowRight size={19} /></span>
          </span>
        </div>
      </StorefrontLink>)}
    </div>
    <span ref={cursor} className={styles.cursor} aria-hidden="true">
      <span className={styles.cursorArrow}><ArrowRight size={20} /></span>
      {gatewayPortals.map(({ id, cursor: label }) => <span key={id} data-cursor-label={id}>{label}</span>)}
    </span>
    <p role="status" className="sr-only">
      {phase === "preparing" ? `Preparing ${portal?.title}…`
        : phase === "handoff" ? `Opening ${portal?.title}…` : ""}
    </p>
    {canSkip && <button ref={skipButton} type="button" className={styles.passageAction} onClick={skip}>
      Skip animation <ArrowRight size={16} aria-hidden />
    </button>}
    {phase === "recovery" && portal && <div className={styles.passageAction}>
      <span role="status">This page is taking longer than expected.</span>
      <a ref={recovery} href={portal.href}>Continue to {portal.title}</a>
    </div>}
  </main>;
}
