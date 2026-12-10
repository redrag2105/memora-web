"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import type { EngravingPreviewResult } from "@/components/3d/studio-engraving";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import { buttonVariants } from "@/components/ui/button";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import type { GemstonePreview, GemstonePreviewResult } from "@/lib/catalog/gemstone-preview";
import type { StudioEngravingPreview } from "@/lib/catalog/studio-engraving";
import { studioAssetSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { needsStudioAsset, studioModelResource, type StudioModelAsset } from "@/lib/catalog/studio-model-resource";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { ConfiguredDesignThumbnail } from "@/components/cart/configured-design-thumbnail";
import { StudioPreviewCaption, studioCanvas, studioStage } from "./studio-layout";

gsap.registerPlugin(useGSAP);
const StudioRingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) => StudioRingCanvas), { ssr: false });
const keyboardOrbit = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const;

function PreviewMessage({ children }: { children: string }) {
  return <p role="status" className="absolute inset-0 grid place-items-center px-5 text-center text-sm text-shop-muted">{children}</p>;
}

export function StudioProductStage({ ringId, ring, saved, savedPreview, name, material, gemstones, engraving, loading, engravingLabel, clearMissingArtwork, sectionHeading }: {
  ringId: string;
  ring?: StudioRing;
  saved: boolean;
  savedPreview?: DesignPreviewDescriptor;
  name: string;
  material?: string;
  gemstones?: readonly GemstonePreview[];
  engraving?: StudioEngravingPreview;
  loading?: boolean;
  engravingLabel?: string;
  clearMissingArtwork?: boolean;
  sectionHeading?: boolean;
}) {
  const endpoint = ring ? `/api/catalog/studio?ring=${ring.templateId}&part=model` : undefined;
  const model = useCatalogRequest(ring && needsStudioAsset(ring, Boolean(engraving)) ? endpoint : undefined);
  const assetData = useMemo(() => studioAssetSchema.safeParse(model.data).data, [model.data]);
  const requestKey = JSON.stringify([ringId, ring?.modelUrl, ring?.mappingVersion]);
  const [retry, setRetry] = useState<{ key: string; attempt: number; asset?: StudioModelAsset; pending?: AbortSignal }>();
  const retryState = retry?.key === requestKey ? retry : undefined;
  const attempt = retryState?.attempt ?? 0;
  const retrying = retryState?.pending && !retryState.pending.aborted;
  const { modelUrl, mappingVersion, gemstoneAnchorMetadata, engravingAnchor } = studioModelResource(ring, retryState?.asset ?? assetData) ?? {};
  const manual = useRef<AbortController>(null);
  const [asset, setAsset] = useState<{ url?: string; attempt: number; status: "ready" | "failed" }>();
  const [gemstoneResult, setGemstoneResult] = useState<{ key: object; results: GemstonePreviewResult[] }>();
  const [engravingResult, setEngravingResult] = useState<{ key: object; result: EngravingPreviewResult }>();
  const [autoRotate, setAutoRotate] = useState(false);
  const [command, setCommand] = useState<StudioViewCommand>();
  const preview = useRef<HTMLDivElement>(null);
  const currentAsset = asset?.url === modelUrl && asset?.attempt === attempt ? asset : undefined;
  const ready = currentAsset?.status === "ready";
  const failed = currentAsset?.status === "failed";
  const modelFailed = failed || (!modelUrl && !model.loading && Boolean(model.error || model.data !== undefined || attempt));
  const onReady = useCallback(() => setAsset({ url: modelUrl, attempt, status: "ready" }), [modelUrl, attempt]);
  const onUnavailable = useCallback(() => setAsset({ url: modelUrl, attempt, status: "failed" }), [modelUrl, attempt]);
  const gemstoneKey = useMemo(() => ({ ringId, gemstones, modelUrl, mappingVersion, gemstoneAnchorMetadata, attempt }),
    [ringId, gemstones, modelUrl, mappingVersion, gemstoneAnchorMetadata, attempt]);
  const onGemstoneStatus = useCallback((results: NonNullable<typeof gemstoneResult>["results"]) =>
    setGemstoneResult({ key: gemstoneKey, results }), [gemstoneKey]);
  const artwork = engraving?.status === "ready" && engravingAnchor !== null && !(model.loading && engravingAnchor === undefined)
    ? engraving.artwork : undefined;
  const engravingKey = useMemo(() => ({ ringId, modelUrl, mappingVersion, attempt, artwork, engravingAnchor }),
    [ringId, modelUrl, mappingVersion, attempt, artwork, engravingAnchor]);
  const onEngravingStatus = useCallback((result: EngravingPreviewResult) => setEngravingResult({ key: engravingKey, result }), [engravingKey]);
  const engravingStatus = engravingResult?.key === engravingKey ? engravingResult.result : undefined;
  const results = ready && gemstoneResult?.key === gemstoneKey ? gemstoneResult.results : [];
  const missing = results.some(({ status }) => status === "unavailable");
  const hint = !ready ? "" : engravingStatus?.status === "shown" ? `${engravingLabel ?? "Illustrative engraving"} · Drag to rotate`
    : engravingStatus?.status === "unavailable" ? (engravingStatus.retained
    ? "Showing the previous engraving preview." : "This engraving preview is unavailable.")
    : missing ? "Some selected gemstones cannot be shown in 3D."
      : engraving?.status === "loading" || (artwork && !engravingStatus) || (gemstones?.length && !results.length)
        ? "Updating preview…" : "Drag to rotate";
  const debug = process.env.NODE_ENV === "development"
    ? modelFailed ? "MODEL_LOAD_FAILED"
      : results.flatMap((result) => result.status === "unavailable" ? [`${result.slotNumber}:${result.reason}`] : []).join(",") || undefined
    : undefined;
  useGSAP(() => {
    if (ready && preview.current && !prefersReducedMotion()) {
      gsap.fromTo(preview.current, { opacity: 0.6 }, { opacity: 1, duration: 0.28, ease: "power2.out", clearProps: "opacity" });
    }
  }, { scope: preview, dependencies: [ready, modelUrl], revertOnUpdate: true });

  useEffect(() => {
    if (!modelUrl || ready || failed) return;
    const timeout = window.setTimeout(onUnavailable, 20_000);
    return () => window.clearTimeout(timeout);
  }, [failed, modelUrl, onUnavailable, ready]);

  useLayoutEffect(() => () => manual.current?.abort(), [requestKey]);

  async function retryModel() {
    if (!endpoint || (manual.current && !manual.current.signal.aborted)) return;
    const controller = new AbortController();
    manual.current = controller;
    setRetry({ key: requestKey, attempt, asset: retryState?.asset, pending: controller.signal });
    let fresh: StudioModelAsset | undefined;
    try {
      const response = await fetch(`${endpoint}&fresh=1`, { cache: "no-store", credentials: "omit",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) });
      if (response.ok) fresh = studioAssetSchema.safeParse(await response.json()).data;
    } catch { /* The last known resource is still a fallback. */ }
    try {
      const { clearStudioModelLoad } = await import("@/components/collection/public-ring-canvas");
      const url = fresh?.modelUrl ?? modelUrl;
      if (url && !controller.signal.aborted) clearStudioModelLoad(url);
    } catch { /* Remount the loading boundary on the next attempt. */ } finally {
      if (manual.current === controller) manual.current = null;
      if (!controller.signal.aborted) setRetry({ key: requestKey, attempt: attempt + 1, asset: fresh ?? retryState?.asset });
    }
  }

  return <figure id="studio-3d-preview" aria-label={`3D product stage for ${name}`} data-preview-diagnostics={debug}
    data-engraving-diagnostic={process.env.NODE_ENV === "development" && engravingStatus?.status === "unavailable" ? engravingStatus.reason : undefined}
    className={studioStage}>
    <div className={studioCanvas}>
      {loading || retrying || (!modelUrl && model.loading) ? <ModelPreviewSkeleton /> : modelFailed ?
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-5 text-center">
          <p role="status" className="text-sm text-shop-muted">The 3D preview could not load.</p>
          <button type="button" className={buttonVariants({ variant: "customer-tertiary", size: "customer" })}
            onClick={() => void retryModel()}>Retry 3D preview</button>
        </div> : savedPreview ? <div className="absolute inset-0 grid place-items-center">
          <ConfiguredDesignThumbnail design={savedPreview} className="w-[clamp(9rem,48%,24rem)] bg-transparent" />
        </div> : !modelUrl ? <PreviewMessage>
        {saved ? "This saved ring has no 3D preview in Studio." : "The 3D preview is currently unavailable."}
      </PreviewMessage> :
        <RingCanvasErrorBoundary key={attempt} resetKey={modelUrl} onError={onUnavailable}
          fallback={<PreviewMessage>The 3D preview could not load.</PreviewMessage>}>
          <div ref={preview} data-lenis-prevent-wheel role="group" aria-label={`3D preview of ${name}. Use arrow keys to rotate, or scroll or pinch to zoom.`}
            tabIndex={ready ? 0 : undefined} className="absolute inset-0 cursor-grab active:cursor-grabbing focus-visible:outline-offset-[-3px]"
            onKeyDown={(event) => {
              const action = keyboardOrbit[event.key as keyof typeof keyboardOrbit];
              if (!action || !ready) return;
              event.preventDefault();
              setCommand({ action });
            }}>
            <StudioRingCanvas modelUrl={modelUrl} metalColor={metalPreviewColor(material ?? "")} command={command}
              autoRotate={autoRotate} onReady={onReady} onUnavailable={onUnavailable}
              gemstoneAnchorMetadata={gemstoneAnchorMetadata} gemstones={gemstones} onGemstoneStatus={onGemstoneStatus}
              artwork={artwork} engravingAnchor={engravingAnchor} engravingKind={engraving?.kind} engravingRingId={ringId} clearMissingArtwork={clearMissingArtwork}
              templateCode={ring?.templateCode} onEngravingStatus={onEngravingStatus} />
          </div>
          {!ready && <ModelPreviewSkeleton />}
        </RingCanvasErrorBoundary>}
    </div>
    <StudioPreviewCaption title={name} ready={ready} autoRotate={autoRotate}
      onView={(action) => setCommand({ action })} onOrbit={() => setAutoRotate((value) => !value)} sectionHeading={sectionHeading}>
      {engravingAnchor === null ? "Base ring preview" : hint}
    </StudioPreviewCaption>
  </figure>;
}
