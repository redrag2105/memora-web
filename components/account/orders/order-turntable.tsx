"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import { loadCatalogRead, useCatalogRequest } from "@/components/collection/use-catalog-request";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import type { OrderDesignSnapshot } from "@/lib/account-orders";
import { designCatalogUrl, designPreviewKey, type DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { designThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import { OrderRingThumbnail } from "./order-journal-row";
import { useRingHandoff } from "./use-ring-handoff";
import styles from "./orders-theatre.module.css";

const Canvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(m => m.StudioRingCanvas), { ssr: false });
const rotation = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const;

// Warm only adjacent public assets after navigation settles. R3F shares this loader
// cache with the visible canvas, so no hidden renderer or extra WebGL context is needed.
export function useWarmOrderModels([previous, next]: (DesignPreviewDescriptor | undefined)[]) {
  useEffect(() => {
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let cancelled = false;
    async function warm(design: DesignPreviewDescriptor) {
      const payload = await loadCatalogRead(designCatalogUrl(design));
      if (cancelled) return;
      const catalog = studioRingSchema.safeParse(payload).data;
      const scene = catalog && designThumbnailScene(design, catalog);
      if (!scene) return;
      const { preloadStudioModel } = await import("@/components/collection/public-ring-canvas");
      if (!cancelled) preloadStudioModel(scene.modelUrl);
    }
    const timer = window.setTimeout(() => {
      for (const design of [previous, next]) {
        if (design) void warm(design).catch(() => { /* The visible request owns fallback and errors. */ });
      }
    }, 350);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [previous, next]);
}

export function OrderTurntable({ ring, orbit, number, wheelZoom = false, fallbackArtwork }: {
  ring: Pick<OrderDesignSnapshot["rings"][number], "templateName" | "materialName" | "preview">;
  orbit?: readonly [number, number]; number: number; wheelZoom?: boolean; fallbackArtwork?: (unavailable: boolean) => ReactNode;
}) {
  const design = ring.preview;
  const request = useCatalogRequest(design && designCatalogUrl(design));
  const requested = useMemo(() => {
    const catalog = studioRingSchema.safeParse(request.data).data;
    return design && catalog && designThumbnailScene(design, catalog);
  }, [design, request.data]);
  // Keep the renderer mounted while the next descriptor resolves, but only
  // enable interaction and display when the requested scene has reported ready.
  const [scene, setScene] = useState(requested);
  if (requested && requested !== scene) setScene(requested);
  const [command, setCommand] = useState<StudioViewCommand>();
  const [ready, setReady] = useState<string>();
  const [failed, setFailed] = useState<string>();
  const key = scene?.key;
  const show = useCallback(() => setReady(key), [key]);
  const fail = useCallback(() => setFailed(key), [key]);
  const active = Boolean(requested && ready === requested.key && failed !== requested.key);
  const [slow, setSlow] = useState<DesignPreviewDescriptor>();
  if (slow && (active || slow !== design)) setSlow(undefined);
  const fallback = !request.loading && (!requested || failed === requested.key);
  const poster = fallback || (!active && (Boolean(fallbackArtwork) || slow === design));
  const visual = poster ? (design ? designPreviewKey(design) : ring.templateName) : active ? key : undefined;
  const { live, still, frameRef } = useRingHandoff(visual, poster);
  useEffect(() => {
    if (!design || active || fallback || fallbackArtwork) return;
    const timer = window.setTimeout(() => setSlow(design), 550);
    return () => window.clearTimeout(timer);
  }, [design, active, fallback, fallbackArtwork]);

  return <div className={styles.turntable} data-rotatable={active} role="group" tabIndex={active ? 0 : undefined}
    aria-label={`Ring ${number} · ${ring.templateName}${active ? ". Rotate with arrow keys or drag" : ""}${active && wheelZoom ? ". Scroll to zoom" : ""}`}
    onKeyDown={event => {
      const action = rotation[event.key as keyof typeof rotation];
      if (!active || !action) return;
      event.preventDefault();
      event.stopPropagation();
      setCommand({ action });
    }}>
    <div ref={live} className={styles.live}>
      {poster && (fallbackArtwork ? fallbackArtwork(fallback) : <OrderRingThumbnail key={visual} exhibition design={design} materialName={ring.materialName} className={styles.poster} />)}
      {scene && failed !== key && <div className={styles.surface} inert={!active}>
        <RingCanvasErrorBoundary resetKey={key} fallback={null} onError={fail}>
          <Canvas frameRef={frameRef} modelUrl={scene.modelUrl} metalColor={scene.metalColor} gemstones={scene.gemstones}
            gemstoneAnchorMetadata={scene.anchors} showGemstones={scene.gemstones.length > 0}
            autoRotate={false} initialOrbit={orbit} transformedParent pageScroll wheelZoom={wheelZoom}
            lightPreset="showroom" onReady={show} onUnavailable={fail} command={command} />
        </RingCanvasErrorBoundary>
      </div>}
    </div>
    <div ref={still} className={styles.still} aria-hidden="true" inert />
  </div>;
}
