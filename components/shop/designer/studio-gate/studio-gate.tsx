"use client";

import { StudioSoundSwitch } from "@/components/shop/designer/studio/studio-sound";

import Image from "next/image";
import { useEffect, useRef, type PointerEvent } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useStorefrontChromeScreen } from "@/components/ui/storefront-chrome-state";
import { GatewayDrafts } from "./gateway-drafts";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { reducedMotionQuery } from "@/lib/motion";
import { gatewayPortals, type GatewayPortal } from "./gateway-portals";
import { GatewayLobby } from "./gateway-lobby";
import { useGatewayPassage } from "./use-gateway-passage";
import styles from "./studio-gate.module.css";

export function StudioGate() {
  const { phase, portal, media, video, prepare, open, recoveryHref, skip } = useGatewayPassage();
  const page = useRef<HTMLElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const follow = useRef<(x: number, y: number, entering: boolean) => void>(null);
  const skipButton = useRef<HTMLButtonElement>(null);
  const recovery = useRef<HTMLAnchorElement>(null);
  const pending = phase !== "idle";
  const canSkip = phase === "preparing" || phase === "playing";
  useStorefrontChromeScreen(pending ? "gateway-passage" : undefined);
  useGSAP(() => {
    const root = page.current;
    const marker = cursor.current;
    const photo = root?.querySelector<HTMLImageElement>("[data-lobby] img");
    if (!root || !marker || !photo) return;
    const preference = matchMedia(reducedMotionQuery);
    const glide = { duration: .28, ease: "sine.out" };
    const xTo = gsap.quickTo(marker, "x", glide);
    const yTo = gsap.quickTo(marker, "y", glide);
    follow.current = (x, y, entering) => {
      if (preference.matches) return;
      xTo(x, entering ? x : undefined);
      yTo(y, entering ? y : undefined);
    };
    if (!preference.matches) {
      const arrival = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } })
        .from("[data-gateway-camera]", { scale: Number(getComputedStyle(root).getPropertyValue("--arrival-scale")) || 1,
          duration: 1.5, clearProps: "transform" }, 0)
        .from("[data-gateway-shade]", { opacity: 1, duration: 1.18, ease: "sine.inOut", clearProps: "opacity" }, 0)
        .from("[data-gateway-sign]", { y: 7, duration: .95, clearProps: "transform" }, .06);
      const play = () => { if (root.dataset.phase === "idle") arrival.play(); };
      const settle = () => {
        photo.removeEventListener("load", play);
        arrival.progress(1);
      };
      if (photo.complete) play();
      else photo.addEventListener("load", play, { once: true });
      const events = new AbortController();
      photo.addEventListener("error", settle, { signal: events.signal });
      root.addEventListener("click", (event) => {
        if (event.target instanceof Element && event.target.closest("[data-portal]")) {
          // Carry the same camera movement into the first video frame.
          arrival.play();
        }
      }, { capture: true, signal: events.signal });
      preference.addEventListener("change", settle, { signal: events.signal });
      return () => {
        events.abort();
        photo.removeEventListener("load", play);
        follow.current = null;
      };
    }
  }, { scope: page });
  useEffect(() => {
    if (canSkip) skipButton.current?.focus({ preventScroll: true });
    if (phase === "recovery") recovery.current?.focus({ preventScroll: true });
  }, [canSkip, phase]);

  function trackDoorway(event: PointerEvent, destination: GatewayPortal) {
    const marker = cursor.current;
    if (!marker || pending || event.pointerType !== "mouse") return;
    follow.current?.(event.clientX, event.clientY, marker.dataset.visible !== "true");
    marker.dataset.portal = String(destination.id);
    marker.dataset.visible = "true";
  }

  return <main ref={page} className={styles.page} data-studio-gate data-phase={phase}>
    <h1 className="sr-only">The House of MEMORA</h1>
    <div className={styles.stage} aria-hidden="true" data-gateway-stage>
      <div className={styles.camera} data-gateway-camera>
        <GatewayLobby />
        {media && <>
          <video key={media.id} ref={video} className={styles.media} preload="auto" muted playsInline
            data-gateway-video data-visible={pending && phase !== "preparing"}>
            {"mobileVideo" in media && <source media="(max-width: 600px) and (max-aspect-ratio: 5/4)" src={media.mobileVideo} type="video/mp4" />}
            <source src={media.video} type="video/mp4" />
          </video>
          <Image alt="" src={media.finalFrame} width={1920} height={1080} unoptimized loading="eager" decoding="async" className="sr-only" />
        </>}
      </div>
    </div>
    <div className={styles.utility} inert={pending}><StudioSoundSwitch className="bg-(--luminous-porcelain)" /><GatewayDrafts disabled={pending} /></div>
    <div className={styles.portals} inert={pending}>
      {gatewayPortals.map((destination) => <StorefrontLink key={destination.id} id={`gateway-portal-${destination.id}`}
        data-portal={destination.id} className={styles.portal} aria-labelledby={`gateway-action-${destination.id} gateway-title-${destination.id}`}
        aria-describedby={`gateway-description-${destination.id}`} href={destination.href} prefetch={destination.prefetch}
        onFocus={() => prepare(destination)} onPointerEnter={() => prepare(destination)}
        aria-busy={portal === destination || undefined} onNavigate={(event) => open(event, destination)}>
        <span className={styles.opening} aria-hidden="true" data-doorway
          onPointerMove={(event) => trackDoorway(event, destination)}
          onPointerLeave={() => { if (cursor.current) cursor.current.dataset.visible = "false"; }} />
        <div className={styles.sign} data-gateway-sign>
          <h2 id={`gateway-title-${destination.id}`}>{destination.title}</h2>
          <span id={`gateway-description-${destination.id}`} className={styles.description}>{destination.description}</span>
          <span className={styles.action} id={`gateway-action-${destination.id}`}>
            {destination.label}
          </span>
        </div>
      </StorefrontLink>)}
    </div>
    <span ref={cursor} className={styles.cursor} aria-hidden="true">
      {gatewayPortals.map(({ id, cursor: label }) => <span key={id} data-cursor-label={id}>{label}</span>)}
    </span>
    <p role="status" className="sr-only">{portal && `Opening ${portal.title}…`}</p>
    {canSkip && <button ref={skipButton} type="button" className={styles.passageAction} onClick={skip}>Skip animation</button>}
    {phase === "recovery" && portal && <div className={styles.passageAction}>
      <span role="status">This page is taking longer than expected.</span>
      <a ref={recovery} href={recoveryHref ?? portal.href}>Continue</a>
    </div>}
  </main>;
}
