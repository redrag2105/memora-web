"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import { Button } from "@/components/ui/button";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import type { StudioEngravingArtwork } from "@/lib/catalog/studio-engraving";
import type { MemoryArModel } from "@/lib/memory-ar-model";
import styles from "./memory-lens.module.css";

const RingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) =>
  StudioRingCanvas), { ssr: false });

export function MemoryArRingModel({ model }: { model?: MemoryArModel }) {
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [command, setCommand] = useState<StudioViewCommand>();
  const [engravingShown, setEngravingShown] = useState(false);
  const available = useCallback(() => setStatus((previous) => previous === "loading" ? "ready" : previous), []);
  const unavailable = useCallback(() => setStatus("unavailable"), []);
  useEffect(() => {
    if (!model || status !== "loading") return;
    const timer = window.setTimeout(unavailable, 15_000);
    return () => window.clearTimeout(timer);
  }, [model, status, unavailable]);
  const kind = model?.kind === "FINGERPRINT" ? "fingerprint" : model?.kind === "SOUNDWAVE" ? "soundwave" : undefined;
  const artwork = useMemo<StudioEngravingArtwork | undefined>(() => model?.artwork && kind ? {
    kind, name: "Production engraving", code: "LOCKED", sampleSvg: model.artwork.sampleSvg, lockedPlacement: model.artwork.placement,
  } : undefined, [model, kind]);
  const onEngravingStatus = useCallback((result: { status: string }) => setEngravingShown(result.status === "shown"), []);
  const disabled = status !== "ready";
  const fallback = <p role="status" className="m-auto p-5 text-center text-sm">The model could not load. Close the scanner and try again.</p>;
  const partial = model?.hasUnmappedGemstones || Boolean(kind && !engravingShown);
  return <figure data-memory-ring-model className={`${styles.reveal} relative isolate mx-2 my-0 grid min-h-0
    grid-rows-[minmax(0,1fr)_auto] overflow-hidden rounded-xl bg-[radial-gradient(ellipse_at_50%_44%,#3b4b49,#17292e_60%,#0e1a1f)] sm:mx-5`}>
    <div className="relative grid min-h-0" data-lenis-prevent-wheel>
      {model && status !== "unavailable" && <RingCanvasErrorBoundary fallback={fallback}>
        <div className="absolute inset-0" aria-label={`3D preview of ${model.name}. Drag to rotate, scroll or pinch to zoom.`}>
          <RingCanvas modelUrl={model.modelUrl} metalColor={metalPreviewColor(model.material)} autoRotate={false}
            command={command} lightPreset="showroom"
            onReady={available} onUnavailable={unavailable}
            templateCode={model.templateCode} engravingRingId={model.ringId} engravingKind={kind}
            engravingAnchor={model.engravingAnchor} gemstoneAnchorMetadata={model.gemstoneAnchorMetadata}
            gemstones={model.gemstones}
            artwork={artwork} onEngravingStatus={onEngravingStatus} />
        </div>
      </RingCanvasErrorBoundary>}
      {status === "loading" && <ModelPreviewSkeleton small className="text-ring-background" />}
      {status === "unavailable" && fallback}
    </div>
    {model && <figcaption className="flex items-end justify-between gap-3 px-4 pb-3 sm:px-6 sm:pb-5">
      <div className="min-w-0">
        <h3 className="font-serif text-xl leading-tight sm:text-3xl">{model.name}</h3>
        <p className="mt-1 text-sm text-ring-background/75">{model.material} · Size {model.size}</p>
        {status === "ready" && partial && <p className="mt-1 text-xs text-ring-background/75">{model.hasUnmappedGemstones
          ? "Gemstone placement could not be verified." : "The engraved detail could not be shown."}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        <Button type="button" variant="customer-inverse-secondary" size="customer-icon" aria-label="Rotate ring left"
          disabled={disabled} onClick={() => setCommand({ action: "left" })}><RotateCcw aria-hidden /></Button>
        <Button type="button" variant="customer-inverse-secondary" size="customer-icon" aria-label="Rotate ring right"
          disabled={disabled} onClick={() => setCommand({ action: "right" })}><RotateCw aria-hidden /></Button>
      </div>
    </figcaption>}
  </figure>;
}
