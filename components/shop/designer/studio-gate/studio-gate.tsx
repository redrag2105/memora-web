"use client";

import Image from "next/image";
import { useRef, type PointerEvent } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { usePendingStorefrontRoute, useStorefrontNavigation } from "@/components/page-transition-layer";
import { GatewayDrafts } from "./gateway-drafts";
import { gatewayLobby, gatewayPortals, type GatewayPortal } from "./gateway-portals";
import styles from "./studio-gate.module.css";

export function StudioGate() {
  const navigate = useStorefrontNavigation();
  const pendingRoute = usePendingStorefrontRoute();
  const opening = gatewayPortals.find(({ href }) => href === pendingRoute);
  const cursor = useRef<HTMLSpanElement>(null);

  function trackDoorway(event: PointerEvent, destination: GatewayPortal) {
    const marker = cursor.current;
    if (!marker || opening || event.pointerType !== "mouse") return;
    marker.style.setProperty("--cursor-x", `${event.clientX}px`);
    marker.style.setProperty("--cursor-y", `${event.clientY}px`);
    marker.dataset.portal = String(destination.id);
    marker.dataset.visible = "true";
  }

  return <main className={styles.page} data-studio-gate>
    <h1 className="sr-only">The House of MEMORA</h1>
    <div className={styles.stage} aria-hidden="true" data-gateway-stage>
      <Image alt="" src={gatewayLobby} width={1920} height={1080} unoptimized preload className={styles.media} />
    </div>
    <div className={styles.utility}><GatewayDrafts disabled={Boolean(opening)} /></div>
    <div className={styles.portals}>
      {gatewayPortals.map((destination) => <StorefrontLink key={destination.id} id={`gateway-portal-${destination.id}`}
        data-portal={destination.id} className={styles.portal} aria-labelledby={`gateway-action-${destination.id} gateway-title-${destination.id}`}
        aria-describedby={`gateway-description-${destination.id}`} href={destination.href} prefetch={destination.prefetch}
        aria-busy={opening === destination || undefined} onNavigate={(event) => {
          if (!navigate) return;
          event.preventDefault();
          if (opening !== destination) navigate(destination.href, { focusContent: true, feedbackTimeout: 8000 });
        }}>
        <span className={styles.opening} aria-hidden="true" data-doorway
          onPointerMove={(event) => trackDoorway(event, destination)}
          onPointerLeave={() => { if (cursor.current) cursor.current.dataset.visible = "false"; }} />
        <div className={styles.sign}>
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
    <p role="status" className="sr-only">{opening && `Opening ${opening.title}…`}</p>
  </main>;
}
