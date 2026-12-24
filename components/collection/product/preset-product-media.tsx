"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Box, ChevronDown, ChevronUp, Hand, ImageIcon, Maximize2, Minimize2, Minus, Pause, Play, Plus, RotateCcw, UserRound } from "lucide-react";
import { memo, Suspense, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import type { EngravingPreviewResult } from "@/components/3d/studio-engraving";
import type { StudioEngravingPreview } from "@/lib/catalog/studio-engraving";
import type { StudioRing } from "@/lib/catalog/studio-retail";
import type { GemstonePreview, GemstonePreviewResult } from "@/lib/catalog/gemstone-preview";
import { usePresetConfiguredImage, type PresetModel } from "./preset-configured-image";
import { calibratedFittingSource, getOnHandCalibration, supportsOnModel, type FittedPhotoView } from "./on-hand-calibration";
import type { FittedPhotoMode } from "./on-hand-stage";
import { reducedMotionQuery } from "@/lib/motion";
import styles from "./preset-product.module.css";

const RingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then((m) => m.StudioRingCanvas), { ssr: false });
const OnHandStage = dynamic(() => import("./on-hand-stage").then((m) => m.OnHandStage), { ssr: false });
export type { PresetModel } from "./preset-configured-image";

function warmPlate(view: FittedPhotoView) {
  void import("./on-hand-skin").then(({ preloadOnHandPlate }) => preloadOnHandPlate(view)).catch(() => {});
}

function ModelUnavailable({ onUnavailable }: { onUnavailable: () => void }) {
  useEffect(onUnavailable, [onUnavailable]);
  return <p className={styles.mediaNotice} role="status">3D is unavailable for this piece.</p>;
}

function Model({ asset, color, gemstones, onUnavailable, fullscreen, onFullscreen, visible, renderVisible, engraving, engravingContext, engravingFocus, onEngravingStatus }: {
  asset: PresetModel & { modelUrl: string }; color: string; gemstones: GemstonePreview[]; onUnavailable: () => void;
  fullscreen: boolean; onFullscreen?: () => void;
  visible: boolean;
  renderVisible: boolean;
  engraving?: StudioEngravingPreview;
  engravingContext?: ProductMediaProps["engravingContext"];
  engravingFocus?: string;
  onEngravingStatus: (result: EngravingPreviewResult) => void;
}) {
  const [ready, setReady] = useState(false);
  const [allowsMotion, setAllowsMotion] = useState(false);
  const [autoRotate, setAutoRotate] = useState<boolean>();
  const [command, setCommand] = useState<StudioViewCommand>();
  const [unmapped, setUnmapped] = useState(false);
  const markReady = useCallback(() => setReady(true), []);
  const pause = useCallback(() => setAutoRotate(false), []);
  const readGemstones = useCallback((results: GemstonePreviewResult[]) => {
    setUnmapped(results.some(({ status }) => status === "unavailable"));
  }, []);
  useEffect(() => {
    const media = window.matchMedia(reducedMotionQuery);
    const update = () => {
      setAllowsMotion(!media.matches);
      if (media.matches) setAutoRotate(false);
    };
    const request = requestAnimationFrame(update);
    media.addEventListener("change", update);
    return () => { cancelAnimationFrame(request); media.removeEventListener("change", update); };
  }, []);
  const [initialPoseShown, setInitialPoseShown] = useState(false);
  useEffect(() => {
    if (!ready || !visible || !allowsMotion || initialPoseShown || autoRotate !== undefined) return;
    const timer = window.setTimeout(() => setInitialPoseShown(true), 750);
    return () => window.clearTimeout(timer);
  }, [allowsMotion, autoRotate, initialPoseShown, ready, visible]);
  const rotating = allowsMotion && (autoRotate ?? initialPoseShown);
  function changeView(action: StudioViewCommand["action"]) {
    pause();
    setCommand({ action });
  }
  const controls = [
    { action: "out", text: "Zoom out", icon: Minus }, { action: "in", text: "Zoom in", icon: Plus },
    { action: "reset", text: "Reset view", icon: RotateCcw },
  ] as const;
  return <>
    <div className={styles.canvas} tabIndex={ready ? 0 : undefined} role="group" aria-busy={!ready}
      aria-label="3D ring preview. Drag or use arrow keys to rotate. Use plus and minus to zoom, or zero to reset."
      onKeyDown={(event) => {
        const keys: Record<string, StudioViewCommand["action"]> = {
          ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", "+": "in", "=": "in", "-": "out", "0": "reset",
        };
        const action = keys[event.key];
        if (action) { event.preventDefault(); changeView(action); }
      }}>
      <RingCanvas modelUrl={asset.modelUrl} gemstoneAnchorMetadata={asset.gemstoneAnchorMetadata}
        engravingFocus={engravingFocus}
        templateCode={engravingContext?.templateCode} engravingRingId={engravingContext?.ringId} engravingAnchor={asset.engravingAnchor}
        engravingKind={engraving?.kind} artwork={engraving?.status === "ready" ? engraving.artwork : undefined}
        onEngravingStatus={onEngravingStatus} clearMissingArtwork
        metalColor={color} gemstones={gemstones} pageScroll autoRotate={ready && visible && rotating} command={command}
        renderPaused={ready && !renderVisible}
        rotationSpeed={.17} metalTransitionSeconds={.22} onInteraction={pause}
        onReady={markReady} onUnavailable={onUnavailable} onGemstoneStatus={readGemstones} />
      {!ready && <ModelPreviewSkeleton />}
    </div>
    {!ready && <span role="status" className="sr-only">Loading interactive ring preview.</span>}
    {ready && <div className={styles.modelControls} role="group" aria-label="3D view controls" data-lenis-prevent-horizontal>
      <button type="button" aria-label="Auto-rotate ring" title={rotating ? "Pause rotation" : "Start rotation"} aria-pressed={rotating} disabled={!allowsMotion}
        onClick={() => setAutoRotate(!rotating)}>{rotating ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}</button>
      {controls.map(({ action, text, icon: Icon }) => <button key={action} type="button" aria-label={text} title={text}
        onClick={() => changeView(action)}><Icon size={17} aria-hidden /></button>)}
      {onFullscreen && <button type="button" onClick={onFullscreen}
        aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen 3D view"}>
        {fullscreen ? <Minimize2 size={17} aria-hidden /> : <Maximize2 size={17} aria-hidden />}
      </button>}
    </div>}
    {ready && Boolean(gemstones.length) && unmapped && <p className={styles.modelCaption}>Some selected stones are unavailable in 3D.</p>}
  </>;
}

type ProductMediaProps = {
  name: string; images: string[]; model: Promise<PresetModel | undefined>; color: string; gemstones: GemstonePreview[];
  catalogRenderOnly?: boolean;
  pauseRotation?: boolean;
  engravingEditing?: boolean;
  onHandTemplate?: string;
  onHandConfigurationReady?: boolean;
  engraving?: StudioEngravingPreview;
  engravingFocus?: string;
  engravingContext?: { ringId: string; templateCode: StudioRing["templateCode"] };
};
const views = [
  { angle: 0, label: "Three-quarter view" },
  { angle: 90, label: "Right side" },
  { angle: 180, label: "Rear view" },
  { angle: 270, label: "Left side" },
] as const;
type MediaView = number | "model" | `angle-${typeof views[number]["angle"]}`;

function Gallery({ name, images, catalogRenderOnly, model, color, gemstones, pauseRotation, onHandTemplate, onHandConfigurationReady,
  engraving, engravingContext, engravingFocus, engravingEditing }: ProductMediaProps) {
  const asset = use(model);
  const [active, setActive] = useState<MediaView>("model");
  const [failed, setFailed] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const thumbnails = useRef<HTMLDivElement>(null);
  const [scrollEdges, setScrollEdges] = useState({ previous: false, next: false });
  const [full, setFull] = useState(false);
  const [fullAvailable, setFullAvailable] = useState(false);
  const [visible, setVisible] = useState(false);
  const [previewStarted, setPreviewStarted] = useState(false);
  const [canRender, setCanRender] = useState(false);
  const [photoMode, setPhotoMode] = useState<FittedPhotoMode | null>();
  const [displayedPhoto, setDisplayedPhoto] = useState<FittedPhotoMode | null>(null);
  const [requestedAngle, setRequestedAngle] = useState<typeof views[number]["angle"]>();
  const modelUrl = !failed && asset?.modelUrl ? asset.modelUrl : undefined;
  const inspectionEntry = engravingFocus?.split(":")[0];
  const lastInspection = useRef<string>(undefined);
  useEffect(() => {
    if (!inspectionEntry || engravingEditing) { lastInspection.current = undefined; return; }
    if (!modelUrl || !asset?.engravingAnchor || lastInspection.current === inspectionEntry) return;
    const frame = requestAnimationFrame(() => {
      lastInspection.current = inspectionEntry;
      setActive("model");
      setPhotoMode((current) => current === undefined ? undefined : null);
    });
    return () => cancelAnimationFrame(frame);
  }, [inspectionEntry, modelUrl, asset?.engravingAnchor, engravingEditing]);
  const sampleKey = useMemo(() => ({ engraving, modelUrl, anchor: asset?.engravingAnchor, mapping: asset?.mappingVersion }),
    [engraving, modelUrl, asset?.engravingAnchor, asset?.mappingVersion]);
  const [sampleResult, setSampleResult] = useState<{ key: typeof sampleKey; result: EngravingPreviewResult }>();
  const readEngraving = useCallback((result: EngravingPreviewResult) => setSampleResult({ key: sampleKey, result }), [sampleKey]);
  const currentSample = sampleResult?.key === sampleKey ? sampleResult.result : undefined;
  const calibration = getOnHandCalibration(onHandTemplate, asset?.modelUrl);
  const canShowPortrait = calibration && supportsOnModel(calibration);
  const fittedSource = useMemo(() => calibratedFittingSource(calibration, Boolean(onHandConfigurationReady), asset?.modelUrl,
    color, gemstones, asset?.gemstoneAnchorMetadata),
    [calibration, onHandConfigurationReady, asset?.modelUrl, color, gemstones, asset?.gemstoneAnchorMetadata]);
  const showFittedPhoto = !engravingEditing && Boolean(fittedSource && photoMode && displayedPhoto);
  const angleIndex = modelUrl ? views.findIndex(({ angle }) => active === `angle-${angle}`) : -1;
  const captureAsset = modelUrl ? asset : undefined;
  const showAngles = !engravingEditing && previewStarted && (visible || full) && canRender && !photoMode;
  function captureSchedule(angle: typeof views[number]["angle"]) {
    const selected = views[angleIndex]?.angle === angle;
    return { enabled: showAngles && (selected || angleIndex < 0 && (requestedAngle ?? 0) === angle), idle: !selected };
  }
  const front = usePresetConfiguredImage(captureAsset, color, gemstones, 180, 0, captureSchedule(0));
  const right = usePresetConfiguredImage(captureAsset, color, gemstones, 180, 90, captureSchedule(90));
  const back = usePresetConfiguredImage(captureAsset, color, gemstones, 180, 180, captureSchedule(180));
  const left = usePresetConfiguredImage(captureAsset, color, gemstones, 180, 270, captureSchedule(270));
  const captures = [front, right, back, left];
  useEffect(() => {
    const update = () => {
      setFullAvailable(document.fullscreenEnabled);
      setFull(document.fullscreenElement === frame.current);
    };
    const id = requestAnimationFrame(update);
    const canPaint = () => {
      setCanRender(!document.hidden && !document.documentElement.hasAttribute("data-dialog-scroll-lock")
        && !frame.current?.closest('[aria-hidden="true"], [inert]'));
    };
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.isIntersecting) setPreviewStarted(true);
      canPaint();
    });
    if (frame.current) observer.observe(frame.current);
    const overlays = new MutationObserver(canPaint);
    overlays.observe(document.documentElement, { attributeFilter: ["data-dialog-scroll-lock"] });
    for (let parent = frame.current?.parentElement; parent && parent !== document.documentElement; parent = parent.parentElement) {
      overlays.observe(parent, { attributeFilter: ["aria-hidden", "inert"] });
    }
    document.addEventListener("visibilitychange", canPaint);
    document.addEventListener("fullscreenchange", update);
    return () => {
      cancelAnimationFrame(id);
      observer.disconnect();
      overlays.disconnect();
      document.removeEventListener("visibilitychange", canPaint);
      document.removeEventListener("fullscreenchange", update);
    };
  }, []);
  const fallback = useCallback(() => {
    setFailed(true);
    if (frame.current && document.fullscreenElement === frame.current) void document.exitFullscreen().catch(() => {});
  }, [setFailed]);
  function toggleFullscreen() {
    const current = frame.current;
    if (!current) return;
    const change = document.fullscreenElement === current ? document.exitFullscreen() : current.requestFullscreen();
    void change.catch(() => {});
  }
  const isModel = (engravingEditing || active === "model") && Boolean(modelUrl);
  const renderVisible = isModel && !showFittedPhoto && (Boolean(engravingEditing) || canRender && (visible || full));
  let engravingCaption: string | undefined;
  if (engraving && modelUrl) {
    if (!isModel || showFittedPhoto) engravingCaption = "Sample engraving is shown in 3D View.";
    else if (!asset?.engravingAnchor || currentSample?.status === "unavailable") engravingCaption = "Sample engraving is unavailable on this model.";
    else if (engraving.status === "unavailable") engravingCaption = "Sample engraving could not load.";
    else if (engraving.status === "ready" && currentSample?.status === "shown") engravingCaption = `Sample engraving · ${engraving.artwork.name}`;
    else engravingCaption = "Updating sample engraving…";
  }
  function chooseView(view: MediaView) {
    setPhotoMode((mode) => mode === undefined ? undefined : null);
    setActive(view);
  }
  const still = captures[angleIndex];
  const photoIndex = typeof active === "number" ? active : 0;
  const photo = still ? still.url : images[photoIndex];
  const label = still ? views[angleIndex].label : catalogRenderOnly ? "Catalog render" : "Catalog photograph";
  const updateRail = useCallback(() => {
    const list = thumbnails.current;
    if (!list) return;
    const previous = list.scrollTop > 1;
    const next = list.scrollHeight - list.clientHeight - list.scrollTop > 1;
    setScrollEdges((current) => current.previous === previous && current.next === next ? current : { previous, next });
  }, []);
  useEffect(() => {
    const list = thumbnails.current;
    if (!list) return;
    const observer = new ResizeObserver(updateRail);
    observer.observe(list);
    const railFrame = requestAnimationFrame(updateRail);
    return () => { observer.disconnect(); cancelAnimationFrame(railFrame); };
  }, [updateRail, modelUrl, images.length, calibration]);
  function scrollThumbnails(direction: number) {
    const list = thumbnails.current;
    if (!list) return;
    list.scrollBy({ top: list.clientHeight * .78 * direction,
      behavior: window.matchMedia(reducedMotionQuery).matches ? "instant" : "smooth" });
  }
  return <>
    <div className={`${styles.mediaRail} ${engravingEditing ? "invisible" : ""}`} inert={engravingEditing}
      aria-hidden={engravingEditing || undefined} data-fixed-modes={calibration ? "true" : undefined}>
      <button type="button" className={styles.mediaChevron} aria-label="Scroll product views up"
        aria-disabled={!scrollEdges.previous} onClick={() => { if (scrollEdges.previous) scrollThumbnails(-1); }}>
        <ChevronUp size={17} aria-hidden />
      </button>
      {calibration && <div className={styles.mediaModes} role="group" aria-label="Ring visualization modes">
        <button type="button" aria-pressed={isModel && !showFittedPhoto} aria-label="3D view" onClick={() => chooseView("model")}>
          <Box size={20} aria-hidden /> <span>3D</span>
        </button>
        <button type="button" disabled={!fittedSource} aria-pressed={showFittedPhoto && displayedPhoto === "hand"} aria-label="On Hand view"
          onPointerEnter={() => warmPlate("hand")} onFocus={() => warmPlate("hand")}
          onClick={() => setPhotoMode("hand")}>
          <Hand size={20} strokeWidth={1.55} aria-hidden /> <span>On Hand</span>
        </button>
        {canShowPortrait && <button type="button" disabled={!fittedSource} aria-pressed={showFittedPhoto && displayedPhoto === "model"}
          aria-label="On Model view" onPointerEnter={() => warmPlate("female")} onFocus={() => warmPlate("female")}
          onClick={() => setPhotoMode("model")}>
          <UserRound size={20} strokeWidth={1.55} aria-hidden /> <span>On Model</span>
        </button>}
      </div>}
      <div ref={thumbnails} className={styles.mediaThumbnails} role="group" aria-label="Product views" data-lenis-prevent onScroll={updateRail}>
      {!calibration && <button type="button" aria-pressed={isModel} aria-label="3D view" disabled={!modelUrl}
        onClick={() => chooseView("model")}>
        <Box size={20} aria-hidden /> <span>3D</span>
      </button>}
      {modelUrl ? views.map(({ angle, label }, index) => {
        const capture = captures[index];
        const selected = !showFittedPhoto && angleIndex === index;
        return <button type="button" key={angle} aria-pressed={selected}
          aria-label={`Configured image · ${label}`} title={label}
          onPointerEnter={() => setRequestedAngle(angle)} onFocus={() => setRequestedAngle(angle)}
          onClick={() => chooseView(`angle-${angle}`)}>
          {capture.url
            ? <Image src={capture.url} alt="" width={60} height={60} unoptimized onError={capture.onError} />
            : <ImageIcon size={17} aria-hidden />}
        </button>;
      }) : images.map((src, index) => <button key={src} type="button" aria-pressed={!isModel && !showFittedPhoto && photoIndex === index}
        aria-label={`${name} · Catalog image ${index + 1}`} onClick={() => chooseView(index)}>
        <Image src={src} alt="" width={60} height={60} sizes="64px" />
      </button>)}
      </div>
      <button type="button" className={styles.mediaChevron} aria-label="Scroll product views down"
        aria-disabled={!scrollEdges.next} onClick={() => { if (scrollEdges.next) scrollThumbnails(1); }}>
        <ChevronDown size={17} aria-hidden />
      </button>
    </div>
    <div className={styles.mediaFrame} ref={frame} data-pdp-media-stage data-signature-model-frame>
      {asset && modelUrl && <div className={styles.modelLayer} data-hidden={!isModel} inert={!isModel || showFittedPhoto}
        aria-hidden={!isModel || showFittedPhoto || undefined}>
        <RingCanvasErrorBoundary fallback={<ModelUnavailable onUnavailable={fallback} />}>
          <Model asset={{ ...asset, modelUrl }} color={color} gemstones={gemstones} onUnavailable={fallback}
            engraving={engraving} engravingContext={engravingContext} onEngravingStatus={readEngraving}
            engravingFocus={isModel && !showFittedPhoto ? engravingFocus : undefined}
            fullscreen={full} onFullscreen={fullAvailable ? toggleFullscreen : undefined}
            renderVisible={renderVisible} visible={renderVisible && !pauseRotation} />
        </RingCanvasErrorBoundary>
      </div>}
      {!isModel && (photo ? <Dialog>
        <DialogTrigger asChild><button type="button" className={styles.imageTrigger} inert={showFittedPhoto}
          aria-hidden={showFittedPhoto || undefined} aria-label={`Enlarge ${name} ${label.toLowerCase()}`}>
          <Image key={photo} src={photo} alt={`${name} ${label.toLowerCase()}`} fill unoptimized={Boolean(still)}
            loading={!modelUrl && !still ? "eager" : undefined} fetchPriority={!modelUrl && !still ? "high" : undefined}
            onError={still?.onError} sizes="(min-width: 960px) 52vw, 100vw"
            className={still ? styles.configuredPhoto : styles.heroPhoto} />
          <span className={styles.modelCaption} role="status">{still?.previous
            ? still.loading ? "Updating ring preview…" : "Previous preview"
            : still && gemstones.length ? `${label} · model-supported stones` : label}</span>
          <span className={styles.enlarge}><Maximize2 size={17} aria-hidden /></span>
        </button></DialogTrigger>
        <DialogContent appearance="luminous" layout="media" className="p-4 sm:p-8 sm:max-w-[56.25rem]" aria-describedby={undefined}>
          <DialogTitle>{name}</DialogTitle>
          <div className="relative h-[min(74dvh,740px)]"><Image src={photo} alt={`${name} ${label.toLowerCase()}`} fill unoptimized={Boolean(still)}
            sizes="(min-width: 960px) 840px, 90vw" className="object-contain" /></div>
        </DialogContent>
      </Dialog> : still && (!previewStarted || still.loading) ? <ModelPreviewSkeleton />
        : <p role="status" className={styles.mediaNotice}>{still ? "This angle is unavailable. Try the 3D view." : "A preview is unavailable for this piece."}</p>)}
      {calibration && photoMode !== undefined && <OnHandStage name={name} calibration={calibration} mode={engravingEditing ? null : photoMode}
        source={fittedSource} fullscreen={full} onFullscreen={fullAvailable ? toggleFullscreen : undefined}
        onDisplayed={setDisplayedPhoto}
        fitNote={engraving ? "Visual preview. Actual appearance and fit may vary. Sample engraving is shown in 3D View." : undefined} />}
      {engravingCaption && !engravingEditing && !showFittedPhoto && <p className={`${styles.modelCaption} ${styles.engravingStatus}`} role="status"
        data-image-caption={!isModel || undefined}
        data-engraving-diagnostic={process.env.NODE_ENV === "development" && currentSample?.status === "unavailable" ? currentSample.reason : undefined}>
        {engravingCaption}
      </p>}
    </div>
    {engravingEditing && engravingCaption && <p className={styles.mediaStatus} role="status">{engravingCaption}</p>}
    {!modelUrl && Boolean(photo) && <span className={styles.mediaStatus} role="status">3D unavailable. Showing the {label.toLowerCase()}.</span>}
  </>;
}

export const PresetProductMedia = memo(function PresetProductMedia(props: ProductMediaProps) {
  return <section className={styles.media} aria-label={`${props.name} gallery`}>
    <Suspense fallback={<div className={styles.mediaFrame} data-pdp-media-stage><ModelPreviewSkeleton /></div>}><Gallery {...props} /></Suspense>
  </section>;
});
