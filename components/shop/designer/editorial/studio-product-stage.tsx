"use client";

import dynamic from "next/dynamic";
import { Maximize2, Minimize2 } from "lucide-react";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import type { EngravingPreviewResult } from "@/components/3d/studio-engraving";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import { buttonVariants } from "@/components/ui/button";
import { PreviewModeSwitcher, previewToolAction } from "@/components/ui/preview-tools";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { metalPreviewColor, presetMetalPreviewColor } from "@/lib/catalog/ring-model-options";
import type { GemstonePreview, GemstonePreviewResult } from "@/lib/catalog/gemstone-preview";
import type { StudioEngravingPreview } from "@/lib/catalog/studio-engraving";
import { studioAssetSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { needsStudioAsset, studioModelResource, type StudioModelAsset } from "@/lib/catalog/studio-model-resource";
import { motionTiming, reducedMotionQuery } from "@/lib/motion";
import type { DesignPreviewDescriptor } from "@/lib/catalog/design-thumbnail";
import { ConfiguredDesignThumbnail } from "@/components/cart/configured-design-thumbnail";
import { StudioPreviewCaption, StudioPreviewToolbar, studioCanvas, studioStage } from "./studio-layout";
import { previewFrame } from "../atelier-shell";
import { calibratedFittingSource, getOnHandCalibration, supportsOnModel } from "@/components/collection/product/on-hand-calibration";
import { warmFittingPlate } from "@/components/collection/product/on-hand-skin";
import type { FittedPhotoMode } from "@/components/collection/product/on-hand-stage";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { cn } from "@/lib/utils";
import styles from "../ivory-atelier.module.css";
import workspace from "./studio-workspace.module.css";

const StudioRingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) => StudioRingCanvas), { ssr: false });
const OnHandStage = dynamic(() => import("@/components/collection/product/on-hand-stage").then(({ OnHandStage }) => OnHandStage), { ssr: false });
const keyboardOrbit = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const;

function PreviewMessage({ children, atelier }: { children: string; atelier?: boolean }) {
  return <p role="status" className={cn("absolute inset-0 grid place-items-center px-5 text-center text-sm", atelier ? "text-(--luminous-muted)" : "text-shop-muted")}>{children}</p>;
}

export const StudioProductStage = memo(function StudioProductStage({ ringId, ring, saved, savedPreview, name, material, gemstones, engraving, loading, engravingLabel, clearMissingArtwork, sectionHeading, atelier, architectural, productHref, fitting, pauseRotation, engravingFocus, engravingEditing, gemstoneEditing, shapeEditing, onDraftGemstoneResults }: {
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
  atelier?: boolean;
  architectural?: boolean;
  productHref?: string;
  fitting?: boolean;
  pauseRotation?: boolean;
  engravingFocus?: string;
  engravingEditing?: boolean;
  gemstoneEditing?: boolean;
  shapeEditing?: boolean;
  onDraftGemstoneResults?: (preview: readonly GemstonePreview[], results: readonly GemstonePreviewResult[]) => void;
}) {
  const endpoint = ring ? `/api/catalog/studio?ring=${ring.templateId}&part=model` : undefined;
  const model = useCatalogRequest(ring && needsStudioAsset(ring, Boolean(atelier || engraving)) ? endpoint : undefined);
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
  const [hasRotated, setHasRotated] = useState(false);
  const acknowledgeRotation = useCallback(() => setHasRotated(true), []);
  const [command, setCommand] = useState<StudioViewCommand>();
  const [fittedView, setFittedView] = useState<{ ringId: string; mode: FittedPhotoMode }>();
  const [displayedView, setDisplayedView] = useState<{ ringId: string; mode: FittedPhotoMode | null }>();
  const [photoToolbar, setPhotoToolbar] = useState<HTMLDivElement | null>(null);
  const [photoStatus, setPhotoStatus] = useState<HTMLDivElement | null>(null);
  const onFittingDisplayed = useCallback((mode: FittedPhotoMode | null) => setDisplayedView({ ringId, mode }), [ringId]);
  const [full, setFull] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const frame = useRef<HTMLElement>(null);
  const fullscreenButton = useRef<HTMLButtonElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const currentAsset = asset?.url === modelUrl && asset?.attempt === attempt ? asset : undefined;
  const ready = currentAsset?.status === "ready";
  const failed = currentAsset?.status === "failed";
  const modelFailed = failed || (!modelUrl && !model.loading && Boolean(model.error || model.data !== undefined || attempt));
  const calibration = atelier ? getOnHandCalibration(ring?.templateId, modelUrl) : undefined;
  const metalColor = atelier ? presetMetalPreviewColor(material ?? "") : metalPreviewColor(material ?? "");
  const fittedSource = useMemo(() => calibratedFittingSource(calibration, Boolean(fitting), modelUrl, metalColor, gemstones, gemstoneAnchorMetadata),
    [fitting, calibration, modelUrl, metalColor, gemstones, gemstoneAnchorMetadata]);
  const hasPortrait = Boolean(calibration && supportsOnModel(calibration));
  const canFit = !engravingEditing && !gemstoneEditing && !shapeEditing && Boolean(fittedSource);
  const photoMode = canFit && fittedView?.ringId === ringId &&
    (fittedView.mode === "hand" || hasPortrait) ? fittedView.mode : null;
  const visiblePhoto = photoMode && displayedView?.ringId === ringId ? displayedView.mode : null;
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
  useLayoutEffect(() => {
    if (!gemstoneEditing || !gemstones) return;
    if (modelFailed) onDraftGemstoneResults?.(gemstones, gemstones.map(({ slotNumber }) => ({
      slotNumber, status: "unavailable", reason: "MODEL_LOAD_FAILED",
    })));
    else if (gemstoneResult?.key === gemstoneKey) onDraftGemstoneResults?.(gemstones, gemstoneResult.results);
  }, [gemstoneEditing, gemstones, gemstoneResult, gemstoneKey, modelFailed, onDraftGemstoneResults]);
  const missing = results.some(({ status }) => status === "unavailable");
  const rotationHint = atelier && hasRotated ? "" : "Drag to rotate";
  const hint = !ready ? "" : engravingStatus?.status === "shown" ? [engravingLabel ?? "Illustrative engraving", rotationHint].filter(Boolean).join(" · ")
    : engravingStatus?.status === "unavailable" ? (engravingStatus.retained
    ? "Showing the previous engraving preview." : "This engraving preview is unavailable.")
      : engraving?.status === "unavailable" ? "Sample engraving could not load."
    : missing ? "Some selected gemstones cannot be shown in 3D."
      : engraving?.status === "loading" || (artwork && !engravingStatus) || (gemstones?.length && !results.length)
        ? "Updating preview…" : rotationHint;
  const debug = process.env.NODE_ENV === "development"
    ? modelFailed ? "MODEL_LOAD_FAILED"
      : results.flatMap((result) => result.status === "unavailable" ? [`${result.slotNumber}:${result.reason}`] : []).join(",") || undefined
    : undefined;
  useGSAP(() => {
    if (ready && preview.current && !window.matchMedia(reducedMotionQuery).matches) {
      gsap.from(preview.current, { opacity: .92, duration: motionTiming.fast / 1000, ease: "power1.out", clearProps: "opacity" });
    }
  }, { scope: preview, dependencies: [ready, modelUrl], revertOnUpdate: true });

  useEffect(() => {
    if (!modelUrl || ready || failed) return;
    const timeout = window.setTimeout(onUnavailable, 20_000);
    return () => window.clearTimeout(timeout);
  }, [failed, modelUrl, onUnavailable, ready]);

  useLayoutEffect(() => () => manual.current?.abort(), [requestKey]);

  useEffect(() => {
    if (!atelier) return;
    let previouslyFull = false;
    const update = () => {
      const isFull = document.fullscreenElement === frame.current;
      setFull(isFull);
      setCanFullscreen(document.fullscreenEnabled);
      if (previouslyFull && !isFull) fullscreenButton.current?.focus({ preventScroll: true });
      previouslyFull = isFull;
    };
    const tick = requestAnimationFrame(update);
    document.addEventListener("fullscreenchange", update);
    return () => { cancelAnimationFrame(tick); document.removeEventListener("fullscreenchange", update); };
  }, [atelier]);

  function toggleFullscreen() {
    if (full) void document.exitFullscreen().catch(() => undefined);
    else void frame.current?.requestFullscreen().catch(() => undefined);
  }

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

  return <figure ref={frame} id="studio-3d-preview" aria-label={`${atelier ? "Design Canvas" : "3D product stage"} for ${name}`} data-preview-diagnostics={debug}
    data-signature-ring={atelier || undefined}
    data-studio-preview-grid={architectural || undefined}
    data-studio-reserve-rail={architectural && Boolean(fittedSource || canFullscreen) || undefined}
    data-preview-ready={atelier ? Boolean(ready) : undefined}
    data-engraving-diagnostic={process.env.NODE_ENV === "development" && engravingStatus?.status === "unavailable" ? engravingStatus.reason : undefined}
    className={atelier ? cn(previewFrame, styles.lensExhibition, workspace.stageFigure, "flex flex-col fullscreen:h-dvh fullscreen:w-full fullscreen:rounded-none") : studioStage}>
      {atelier && (!architectural || canFit || canFullscreen) && <div data-studio-preview-rail={architectural || undefined}
        className={architectural ? undefined : cn(workspace.previewBar, "relative z-10 flex shrink-0 items-center justify-between gap-1 px-2 pt-2 sm:px-3 sm:pt-3")}>
        <PreviewModeSwitcher vertical={architectural} value={visiblePhoto ?? "3d"}
          onWarm={canFit ? warmFittingPlate : undefined}
          available={(mode) => canFit && (mode === "hand" || hasPortrait)}
          onSelect={(mode) => setFittedView(mode === "3d" ? undefined : { ringId, mode })} />
        {canFullscreen && <button ref={fullscreenButton} type="button" className={cn(previewToolAction, "shrink-0")}
          aria-label={full ? "Exit fullscreen" : "Fullscreen"} onClick={toggleFullscreen}>
          {full ? <Minimize2 size={16} aria-hidden /> : <Maximize2 size={16} aria-hidden />}
        </button>}
      </div>}
    <div data-studio-preview-canvas={architectural || undefined}
      className={atelier ? cn("relative min-w-0", full ? "min-h-0 flex-1" : workspace.stageCanvas, styles.exhibitionStage) : studioCanvas}
      data-signature-model-frame={atelier && !full || undefined}>
      <div className={cn("absolute inset-0", visiblePhoto && "invisible")} inert={Boolean(visiblePhoto)}>
      {loading || retrying || (!modelUrl && model.loading) ? <ModelPreviewSkeleton /> : modelFailed ?
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-5 text-center">
          <p role="status" className="text-sm text-shop-muted">The 3D preview could not load.</p>
          <button type="button" className={buttonVariants({ variant: atelier ? "customer-secondary" : "customer-tertiary", size: "customer" })}
            onClick={() => void retryModel()}>Retry 3D preview</button>
        </div> : savedPreview ? <div className="absolute inset-0 grid place-items-center">
          <ConfiguredDesignThumbnail design={savedPreview} className="w-[clamp(9rem,48%,24rem)] bg-transparent" />
        </div> : !modelUrl ? <PreviewMessage atelier={atelier}>
        {saved ? "This saved ring has no 3D preview in Studio." : "The 3D preview is currently unavailable."}
      </PreviewMessage> :
        <RingCanvasErrorBoundary key={attempt} resetKey={modelUrl} onError={onUnavailable}
          fallback={<PreviewMessage atelier={atelier}>The 3D preview could not load.</PreviewMessage>}>
          <div ref={preview} data-lenis-prevent-wheel={!atelier || full ? "" : undefined} role="group"
            aria-label={`3D preview of ${name}. Use arrow keys to rotate${atelier && !full ? "." : ", or scroll or pinch to zoom."}`}
            tabIndex={ready && !visiblePhoto ? 0 : undefined}
            className={cn("absolute inset-0 cursor-grab active:cursor-grabbing focus-visible:outline-offset-[-3px]", atelier && !ready && "opacity-0")}
            onKeyDown={(event) => {
              const action = keyboardOrbit[event.key as keyof typeof keyboardOrbit];
              if (!action || !ready) return;
              event.preventDefault();
              setCommand({ action });
            }}>
            <StudioRingCanvas modelUrl={modelUrl} metalColor={metalColor} command={command} preserveView={atelier} pageScroll={Boolean(atelier && !full)}
              autoRotate={autoRotate && !photoMode && !pauseRotation} atelierLighting={atelier ? "pavilion" : false}
              onInteraction={atelier ? acknowledgeRotation : undefined} onReady={onReady} onUnavailable={onUnavailable}
              engravingFocus={engravingEditing ? engravingFocus : undefined}
              gemstoneAnchorMetadata={gemstoneAnchorMetadata} gemstones={gemstones} onGemstoneStatus={onGemstoneStatus}
              artwork={artwork} engravingAnchor={engravingAnchor} engravingKind={engraving?.kind} engravingRingId={ringId} clearMissingArtwork={clearMissingArtwork}
              templateCode={ring?.templateCode} onEngravingStatus={onEngravingStatus} />
          </div>
          {!ready && <ModelPreviewSkeleton />}
        </RingCanvasErrorBoundary>}
      </div>
      {calibration && <div className="pointer-events-none absolute inset-0 z-5 [--pdp-ease:var(--luminous-ease)] [--pdp-ink:var(--luminous-ocean)]">
        <OnHandStage key={ringId} name={name} calibration={calibration} mode={photoMode} source={fittedSource}
          fullscreen={full} onDisplayed={onFittingDisplayed} studioToolbar={photoToolbar} studioStatus={photoStatus} />
      </div>}
    </div>
    {atelier ? <StudioPreviewToolbar photo={Boolean(visiblePhoto)} photoToolbar={setPhotoToolbar} photoStatus={setPhotoStatus} ready={ready} orbiting={autoRotate}
      onZoom={(action) => setCommand({ action })} onOrbit={() => setAutoRotate((value) => !value)} hint={engravingAnchor === null ? "Base ring preview" : hint}>
      {!engravingEditing && !calibration && productHref?.startsWith("/collection/") &&
        <Link href={productHref} className="text-center text-xs underline">View product</Link>}
    </StudioPreviewToolbar> : <StudioPreviewCaption title={name} ready={ready} autoRotate={autoRotate}
      onView={(action) => setCommand({ action })} onOrbit={() => setAutoRotate((value) => !value)} sectionHeading={sectionHeading}>
      {engravingAnchor === null ? "Base ring preview" : hint}
    </StudioPreviewCaption>}
  </figure>;
});
