"use client";

import { Maximize2, Minimize2, Minus, Plus, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useRenderedRingImage } from "@/components/cart/use-rendered-ring-image";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { PreviewZoomControls, previewToolAction, type ZoomAction } from "@/components/ui/preview-tools";
import type { DesignThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { photoCalibration, photoPlate, type FittedPhotoView, type OnHandCalibration, type PortraitModel } from "./on-hand-calibration";
import { loadOnHandPlate, paintSkinTone } from "./on-hand-skin";
import styles from "./on-hand-stage.module.css";

export type FittedPhotoMode = "hand" | "model";
type Source = Omit<DesignThumbnailScene, "fittedProjection">;
type Phase = "loading" | "ready" | "failed";
type PhotoRequest = { view: FittedPhotoView; key: string; source: Source };
type Paint = (value: number) => void;
const zoomStops = [1, 1.28, 1.6, 2];
const models = ["female", "male"] as const;

function PhotoScene({ name, view, calibration, source, requestKey, shown, outgoing, zoom, fullscreen, studio, tone, register, report }: {
  name: string; view: FittedPhotoView; calibration: OnHandCalibration; source?: Source; requestKey: string;
  shown: boolean; outgoing: boolean; zoom: number; fullscreen: boolean; studio: boolean; tone: RefObject<number>;
  register: (key: string, paint?: Paint) => void;
  report: (key: string, phase?: Phase) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painted = useRef(false);
  const [plate, setPlate] = useState<Phase>("loading");
  const [decoded, setDecoded] = useState<string>();
  const ring = useRenderedRingImage(source && plate !== "failed" ? {
    ...source, key: JSON.stringify([source.key, calibration.version, requestKey]), fittedProjection: calibration.projection,
  } : undefined);
  const ringReady = Boolean(ring.url && ring.url === decoded);
  const phase = plate === "failed" || !source || (!ring.url && !ring.loading) ? "failed"
    : plate === "ready" && ringReady ? "ready" : "loading";

  const highQuality = fullscreen || zoom > 0;
  useEffect(() => {
    const controller = new AbortController();
    void loadOnHandPlate(view, highQuality, controller.signal, studio).then((data) => {
      const target = canvas.current;
      if (controller.signal.aborted || !target) return;
      const context = target.getContext("2d");
      if (!context) { setPlate("failed"); return; }
      const { width, height, data: pixels } = data.source;
      const output = new ImageData(new Uint8ClampedArray(pixels), width, height);
      let lastTone: number | undefined;
      const paint = (value: number) => {
        if (value === lastTone) return;
        paintSkinTone(context, data, output, value);
        lastTone = value;
      };
      // Resize and paint in one task, keeping the previous frame until the new plate is ready.
      target.width = width;
      target.height = height;
      paint(tone.current);
      register(requestKey, paint);
      painted.current = true;
      setPlate("ready");
    }).catch(() => { if (!controller.signal.aborted && !painted.current) setPlate("failed"); });
    return () => controller.abort();
  }, [highQuality, register, requestKey, studio, tone, view]);
  useEffect(() => () => register(requestKey), [register, requestKey]);
  useEffect(() => report(requestKey, phase), [phase, report, requestKey]);
  useEffect(() => () => report(requestKey), [report, requestKey]);

  const spec = photoPlate(view);
  const plateStyle = {
    "--hand-zoom": zoomStops[zoom],
    "--hand-x": `${100 * calibration.anchor[0] / spec.width}%`,
    "--hand-y": `${100 * calibration.anchor[1] / spec.height}%`,
    "--ring-frame": `${100 * calibration.frameSize / spec.width}%`,
    "--finger-angle": `${calibration.fingerAngle}deg`,
  } as CSSProperties;
  return <div className={styles.photoScene} data-photo-view={view} data-current={shown} data-outgoing={outgoing} aria-hidden={!shown || undefined}>
    <div className={styles.plate} style={plateStyle}>
      <canvas ref={canvas} role="img" aria-label={`${name} on ${view === "hand" ? "a hand" : `the ${view} model's hand`}`} />
      <div className={styles.ring} data-ready={ringReady} aria-hidden="true">
        {/* Calibrated local blob from the shared GLB renderer. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {ring.url && <img key={ring.url} src={ring.url} alt="" onLoad={() => setDecoded(ring.url)} onError={ring.onError} />}
      </div>
    </div>
  </div>;
}

export function OnHandStage({ name, calibration, mode, source, fullscreen, onFullscreen, onDisplayed, fitNote, studioToolbar, studioStatus }: {
  name: string; calibration: OnHandCalibration; mode: FittedPhotoMode | null;
  source?: Source; fullscreen: boolean; onFullscreen?: () => void;
  onDisplayed?: (mode: FittedPhotoMode | null) => void;
  fitNote?: string;
  studioToolbar?: HTMLElement | null;
  studioStatus?: HTMLElement | null;
}) {
  const studio = studioToolbar !== undefined;
  const [model, setModel] = useState<PortraitModel>("female");
  const [zoom, setZoom] = useState(0);
  const [attempts, setAttempts] = useState<Partial<Record<FittedPhotoView, number>>>({});
  const [toneValue, setToneValue] = useState(50);
  const [statuses, setStatuses] = useState<Record<string, Phase>>({});
  const [frame, setFrame] = useState<{ current?: PhotoRequest; outgoing?: PhotoRequest }>({});
  const { current, outgoing } = frame;
  const tone = useRef(50);
  const paintFrame = useRef<number | null>(null);
  const paints = useRef(new Map<string, Paint>());
  const view = mode === "model" ? model : mode ?? undefined;
  const attempt = view ? attempts[view] ?? 0 : 0;
  const requested = useMemo(() => view && source ? { view, key: JSON.stringify([view, source.key, attempt]), source } : undefined,
    [view, source, attempt]);
  const requestedPhase = requested && statuses[requested.key];
  const shown = Boolean(mode && current && source);
  const displayedMode = shown ? current?.view === "hand" ? "hand" : "model" : null;
  const label = mode === "model" ? "On Model" : "On Hand";
  const visibleLabel = displayedMode === "hand" ? "On Hand" : "On Model";
  const toneLabel = toneValue === 0 ? "Lightest" : toneValue < 35 ? "Light" : toneValue < 65 ? "Medium" : toneValue < 100 ? "Deep" : "Deepest";

  const register = useCallback((key: string, paint?: Paint) => {
    if (paint) paints.current.set(key, paint);
    else paints.current.delete(key);
  }, []);
  const report = useCallback((key: string, phase?: Phase) => {
    setStatuses((old) => {
      if (old[key] === phase) return old;
      const next = { ...old };
      if (phase) next[key] = phase;
      else delete next[key];
      return next;
    });
  }, []);

  useLayoutEffect(() => {
    if (!requested || requestedPhase !== "ready" || current?.key === requested.key) return;
    const next = requestAnimationFrame(() => {
      if (studio && current?.view !== requested.view) setZoom(0);
      setFrame((old) => ({ current: requested, outgoing: studio ? undefined : old.current }));
    });
    return () => cancelAnimationFrame(next);
  }, [current, requested, requestedPhase, studio]);
  useLayoutEffect(() => {
    if (mode && !outgoing) return;
    const end = window.setTimeout(() => setFrame((old) => mode ? { current: old.current } : {}),
      studio || prefersReducedMotion() ? 0 : mode ? 260 : 340);
    return () => window.clearTimeout(end);
  }, [outgoing, mode, studio]);
  // Notify Studio before paint so the transparent photo and the live model switch together.
  useLayoutEffect(() => onDisplayed?.(displayedMode), [displayedMode, onDisplayed]);
  useEffect(() => () => { if (paintFrame.current !== null) cancelAnimationFrame(paintFrame.current); }, []);

  function changeTone(value: number) {
    tone.current = value;
    setToneValue(value);
    if (paintFrame.current !== null) return;
    paintFrame.current = requestAnimationFrame(() => {
      paintFrame.current = null;
      paints.current.forEach((paint) => paint(tone.current));
    });
  }

  const scenes = new Map<string, PhotoRequest>();
  for (const scene of [outgoing, current, requested]) {
    if (scene) scenes.set(scene.key, scene);
  }
  const failed = requestedPhase === "failed" || !source;
  const failure = shown ? `${label} could not load. Showing the previous preview.` : `${label} could not load. Showing 3D View.`;
  const retry = () => {
    if (view) setAttempts((old) => ({ ...old, [view]: (old[view] ?? 0) + 1 }));
  };
  const changeZoom = (action: ZoomAction) => setZoom((old) => action === "reset" ? 0
    : Math.max(0, Math.min(zoomStops.length - 1, old + (action === "in" ? 1 : -1))));
  const modelControls = studio ? shown && current?.view !== "hand" : mode === "model";
  const portraitControls = modelControls && <div className={studio ? styles.studioModel : styles.modelSwitch}
    role="group" aria-label="Portrait model" data-model={model}>
    {models.map((option) => <button key={option} type="button" aria-pressed={model === option} onClick={() => setModel(option)}>
      {option === "female" ? "Female" : "Male"}
    </button>)}
  </div>;
  const fullscreenControl = onFullscreen && <button type="button" className={studio ? previewToolAction : undefined}
    title={fullscreen ? "Exit fullscreen" : `Fullscreen ${label} preview`}
    aria-label={fullscreen ? "Exit fullscreen" : `Fullscreen ${label} preview`} onClick={onFullscreen}>
    {fullscreen ? <Minimize2 size={17} aria-hidden /> : <Maximize2 size={17} aria-hidden />}
  </button>;
  return <>
    <div className={styles.layer} data-shown={shown} data-studio-fitting={studio || undefined} data-portrait={Boolean(current && current.view !== "hand")}
      inert={!shown} role="group" aria-label={`${studio && shown ? visibleLabel : label} preview`} aria-hidden={!shown || undefined}>
      <div className={styles.photoRoom}>
        {Array.from(scenes.values()).map((scene) => <PhotoScene key={scene.key} name={name} view={scene.view} source={scene.source} requestKey={scene.key}
          shown={scene.key === current?.key} outgoing={scene.key === outgoing?.key} calibration={photoCalibration(calibration, scene.view)}
          zoom={zoom} fullscreen={fullscreen} studio={studio} tone={tone} register={register} report={report} />)}
      </div>
      {!studio && <>{portraitControls}
      <label className={styles.skinControl}>
        <span className="sr-only">Skin tone</span>
        <span aria-hidden="true">Lighter</span>
        <input aria-valuetext={toneLabel} type="range" min={0} max={100} value={toneValue} onChange={(event) => changeTone(event.target.valueAsNumber)} />
        <span aria-hidden="true">Darker</span>
      </label>
      <div className={styles.tools} role="group" aria-label={`${label} view controls`}>
        <button type="button" disabled={zoom === 0} aria-label={`Zoom out ${mode === "model" ? "on model" : "on hand"}`} onClick={() => changeZoom("out")}><Minus size={17} aria-hidden /></button>
        <button type="button" disabled={zoom === zoomStops.length - 1} aria-label={`Zoom in ${mode === "model" ? "on model" : "on hand"}`} onClick={() => changeZoom("in")}><Plus size={17} aria-hidden /></button>
        <button type="button" aria-label={`Reset ${label} zoom`} onClick={() => changeZoom("reset")}><RotateCcw size={17} aria-hidden /></button>
        {fullscreenControl}
      </div>
      <p className={styles.note} role="status">{requestedPhase === "failed" ? "This preview could not load. " :
        current?.key !== requested?.key ? "Updating preview…" : fitNote ?? "Visual preview. Actual appearance and fit may vary."}
        {requestedPhase === "failed" && source && <button type="button" onClick={retry}>Retry</button>}
      </p></>}
    </div>
    {!studio && mode && !shown && <div className={styles.fallback} role="status">{failed ? failure : `Preparing ${label} preview…`}
      {requestedPhase === "failed" && source && <button type="button" onClick={retry}>Retry</button>}
    </div>}
    {shown && studioToolbar && createPortal(<div className={styles.studioTools} data-fitting-toolbar>
      {portraitControls}
      <Popover>
        <PopoverTrigger asChild><button type="button" className={previewToolAction}>
          <span className={styles.swatch} data-tone={toneLabel} aria-hidden /> Skin tone
        </button></PopoverTrigger>
        <PopoverContent align="center" side="top" sideOffset={9} collisionPadding={12} motion="slide" aria-label="Skin tone"
          portalContainer={fullscreen ? studioToolbar.closest("figure") : undefined} className={styles.tonePopover}>
          <div className={styles.toneHeader}><PopoverTitle>Skin tone</PopoverTitle><span className={styles.swatch} data-tone={toneLabel} aria-hidden /></div>
          <Slider appearance="atelier" thumbLabel="Skin tone" thumbValueText={toneLabel} min={0} max={100}
            value={[toneValue]} onValueChange={([tone]) => changeTone(tone)} />
          <div className={styles.toneLabels} aria-hidden><span>Lighter</span><span>Deeper</span></div>
          <button type="button" className={previewToolAction} onClick={() => changeTone(50)}>Reset skin tone</button>
        </PopoverContent>
      </Popover>
      <PreviewZoomControls label={modelControls ? "On Model zoom" : "On Hand zoom"} suffix={modelControls ? "on model" : "on hand"}
        onAction={changeZoom} disabled={!shown} canZoomIn={zoom < zoomStops.length - 1} canZoomOut={zoom > 0} />
      {fullscreenControl}
    </div>, studioToolbar)}
    {mode && studioStatus && requestedPhase === "failed" && createPortal(
      <p className={styles.studioFitNote} role="status">{failure}<button type="button" onClick={retry}>Retry</button></p>, studioStatus)}
    {shown && studioStatus && requestedPhase === "ready" && fitNote && createPortal(
      <p className={styles.studioFitNote}>{fitNote}</p>, studioStatus)}
  </>;
}
