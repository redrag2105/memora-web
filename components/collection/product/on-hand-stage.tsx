"use client";

import { Maximize2, Minimize2, Minus, Plus, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { useRenderedRingImage } from "@/components/cart/use-rendered-ring-image";
import type { DesignThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { photoCalibration, photoPlate, type FittedPhotoView, type OnHandCalibration, type PortraitModel } from "./on-hand-calibration";
import { loadOnHandPlate, paintSkinTone } from "./on-hand-skin";
import styles from "./on-hand-stage.module.css";

export type FittedPhotoMode = "hand" | "model";
type Source = Omit<DesignThumbnailScene, "fittedProjection">;
type Phase = "loading" | "ready" | "failed";
type Status = { key: string; phase: Phase };
type Paint = (value: number) => void;
const zoomStops = [1, 1.28, 1.6, 2];
const models = ["female", "male"] as const;

function PhotoScene({ name, view, calibration, source, requestKey, shown, outgoing, zoom, fullscreen, tone, register, report }: {
  name: string; view: FittedPhotoView; calibration: OnHandCalibration; source?: Source; requestKey: string;
  shown: boolean; outgoing: boolean; zoom: number; fullscreen: boolean; tone: RefObject<number>;
  register: (view: FittedPhotoView, paint?: Paint) => void;
  report: (view: FittedPhotoView, status?: Status) => void;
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
    void loadOnHandPlate(view, highQuality, controller.signal).then((data) => {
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
      register(view, paint);
      painted.current = true;
      setPlate("ready");
    }).catch(() => { if (!controller.signal.aborted && !painted.current) setPlate("failed"); });
    return () => controller.abort();
  }, [highQuality, register, tone, view]);
  useEffect(() => () => register(view), [register, view]);
  useEffect(() => report(view, { key: requestKey, phase }), [phase, report, requestKey, view]);
  useEffect(() => () => report(view), [report, view]);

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

export function OnHandStage({ name, calibration, mode, source, fullscreen, onFullscreen, onDisplayed, fitNote }: {
  name: string; calibration: OnHandCalibration; mode: FittedPhotoMode | null;
  source?: Source; fullscreen: boolean; onFullscreen?: () => void;
  onDisplayed?: (mode: FittedPhotoMode | null) => void;
  fitNote?: string;
}) {
  const [model, setModel] = useState<PortraitModel>("female");
  const [zoom, setZoom] = useState(0);
  const [attempts, setAttempts] = useState<Partial<Record<FittedPhotoView, number>>>({});
  const [toneLabel, setToneLabel] = useState("Medium");
  const [statuses, setStatuses] = useState<Partial<Record<FittedPhotoView, Status>>>({});
  const [frame, setFrame] = useState<{ current?: FittedPhotoView; outgoing?: FittedPhotoView }>({});
  const { current: currentView, outgoing } = frame;
  const tone = useRef(50);
  const paintFrame = useRef<number | null>(null);
  const paints = useRef(new Map<FittedPhotoView, Paint>());
  const requested = mode === "model" ? model : mode ?? undefined;
  const requestKey = (view: FittedPhotoView) => JSON.stringify([source?.key, attempts[view] ?? 0]);
  const requestedPhase = requested && statuses[requested]?.key === requestKey(requested) ? statuses[requested]?.phase : undefined;
  const visiblePhase = currentView && statuses[currentView]?.key === requestKey(currentView) ? statuses[currentView]?.phase : undefined;
  const shown = Boolean(mode && currentView && source && visiblePhase !== "failed");
  const label = mode === "model" ? "On Model" : "On Hand";

  const register = useCallback((view: FittedPhotoView, paint?: Paint) => {
    if (paint) paints.current.set(view, paint);
    else paints.current.delete(view);
  }, []);
  const report = useCallback((view: FittedPhotoView, status?: Status) => {
    setStatuses((old) => old[view]?.key === status?.key && old[view]?.phase === status?.phase ? old : { ...old, [view]: status });
  }, []);

  useEffect(() => {
    if (!requested || requestedPhase !== "ready") return;
    const next = requestAnimationFrame(() => setFrame((old) => old.current === requested ? old : { current: requested, outgoing: old.current }));
    return () => cancelAnimationFrame(next);
  }, [requested, requestedPhase]);
  useEffect(() => {
    if (mode && !outgoing) return;
    const end = window.setTimeout(() => setFrame((old) => mode ? { current: old.current } : {}), prefersReducedMotion() ? 0 : 260);
    return () => window.clearTimeout(end);
  }, [outgoing, mode]);
  useEffect(() => onDisplayed?.(shown ? currentView === "hand" ? "hand" : "model" : null), [currentView, onDisplayed, shown]);
  useEffect(() => () => { if (paintFrame.current !== null) cancelAnimationFrame(paintFrame.current); }, []);

  function changeTone(value: number) {
    tone.current = value;
    setToneLabel(value === 0 ? "Lightest" : value < 35 ? "Light" : value < 65 ? "Medium" : value < 100 ? "Deep" : "Deepest");
    if (paintFrame.current !== null) return;
    paintFrame.current = requestAnimationFrame(() => {
      paintFrame.current = null;
      paints.current.forEach((paint) => paint(tone.current));
    });
  }

  const activeScenes = (["hand", "female", "male"] as const).filter((view) =>
    view === requested || view === currentView || view === outgoing);
  const status = requestedPhase === "failed" || !source ? `${label} is unavailable for this configuration.` : `Preparing ${label} preview…`;
  const retry = () => {
    if (requested) setAttempts((old) => ({ ...old, [requested]: (old[requested] ?? 0) + 1 }));
  };
  return <>
    <div className={styles.layer} data-shown={shown} data-portrait={currentView !== undefined && currentView !== "hand"}
      inert={!shown} role="group" aria-label={`${label} preview`} aria-hidden={!shown || undefined}>
      <div className={styles.photoRoom}>
        {activeScenes.map((view) => <PhotoScene key={`${view}:${attempts[view] ?? 0}`} name={name} view={view} source={source} requestKey={requestKey(view)}
          shown={view === currentView} outgoing={view === outgoing} calibration={photoCalibration(calibration, view)}
          zoom={zoom} fullscreen={fullscreen} tone={tone} register={register} report={report} />)}
      </div>
      {mode === "model" && <div className={styles.modelSwitch} role="group" aria-label="Portrait model" data-model={model}>
        {models.map((option) => <button key={option} type="button" aria-pressed={model === option} onClick={() => setModel(option)}>
          {option === "female" ? "Female" : "Male"}
        </button>)}
      </div>}
      <label className={styles.skinControl}>
        <span className="sr-only">Skin tone</span>
        <span aria-hidden="true">Lighter</span>
        <input aria-valuetext={toneLabel} type="range" min={0} max={100} defaultValue={50} onChange={(event) => changeTone(event.target.valueAsNumber)} />
        <span aria-hidden="true">Darker</span>
      </label>
      <div className={styles.tools} role="group" aria-label={`${label} view controls`}>
        <button type="button" disabled={zoom === 0} aria-label={`Zoom out ${mode === "model" ? "on model" : "on hand"}`} onClick={() => setZoom(zoom - 1)}><Minus size={17} aria-hidden /></button>
        <button type="button" disabled={zoom === zoomStops.length - 1} aria-label={`Zoom in ${mode === "model" ? "on model" : "on hand"}`} onClick={() => setZoom(zoom + 1)}><Plus size={17} aria-hidden /></button>
        <button type="button" aria-label={`Reset ${label} zoom`} onClick={() => setZoom(0)}><RotateCcw size={17} aria-hidden /></button>
        {onFullscreen && <button type="button" aria-label={fullscreen ? "Exit fullscreen" : `Fullscreen ${label} preview`} onClick={onFullscreen}>
          {fullscreen ? <Minimize2 size={17} aria-hidden /> : <Maximize2 size={17} aria-hidden />}
        </button>}
      </div>
      <p className={styles.note} role="status">{requestedPhase === "failed" ? "This preview could not load. " :
        currentView !== requested || visiblePhase !== "ready" ? "Updating preview…" : fitNote ?? "Visual preview. Actual appearance and fit may vary."}
        {requestedPhase === "failed" && source && <button type="button" onClick={retry}>Retry</button>}
      </p>
    </div>
    {mode && !shown && <div className={styles.fallback} role="status">{status}
      {requestedPhase === "failed" && source && <button type="button" onClick={retry}>Retry</button>}
    </div>}
  </>;
}
