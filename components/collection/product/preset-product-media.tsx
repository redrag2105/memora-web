"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Box, ImageIcon, Maximize2, Minimize2, Minus, Pause, Play, Plus, RotateCcw } from "lucide-react";
import { memo, Suspense, use, useCallback, useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import type { GemstonePreview, GemstonePreviewResult } from "@/lib/catalog/gemstone-preview";
import { usePresetConfiguredImage, type PresetModel } from "./preset-configured-image";
import { reducedMotionQuery } from "@/lib/motion";
import styles from "./preset-product.module.css";

const RingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then((m) => m.StudioRingCanvas), { ssr: false });
export type { PresetModel } from "./preset-configured-image";

function ModelUnavailable({ onUnavailable }: { onUnavailable: () => void }) {
  useEffect(onUnavailable, [onUnavailable]);
  return <p className={styles.mediaNotice} role="status">3D is unavailable for this piece.</p>;
}

function Model({ asset, color, gemstones, onUnavailable, fullscreen, onFullscreen, visible }: {
  asset: PresetModel & { modelUrl: string }; color: string; gemstones: GemstonePreview[]; onUnavailable: () => void;
  fullscreen: boolean; onFullscreen?: () => void;
  visible: boolean;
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
  const rotating = allowsMotion && (autoRotate ?? true);
  function changeView(action: StudioViewCommand["action"]) {
    pause();
    setCommand({ action });
  }
  const controls = [
    { action: "out", text: "Zoom out", icon: Minus }, { action: "in", text: "Zoom in", icon: Plus },
    { action: "reset", text: "Reset view", icon: RotateCcw },
  ] as const;
  return <>
    <div className={styles.canvas} tabIndex={ready ? 0 : undefined} role="group"
      aria-label="3D ring preview. Drag or use arrow keys to rotate. Use plus and minus to zoom."
      onKeyDown={(event) => {
        const keys: Record<string, StudioViewCommand["action"]> = {
          ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", "+": "in", "=": "in", "-": "out", "0": "reset",
        };
        const action = keys[event.key];
        if (action) { event.preventDefault(); changeView(action); }
      }}>
      <RingCanvas modelUrl={asset.modelUrl} gemstoneAnchorMetadata={asset.gemstoneAnchorMetadata}
        metalColor={color} gemstones={gemstones} pageScroll autoRotate={ready && visible && rotating} command={command}
        rotationSpeed={.17} metalTransitionSeconds={.22} onInteraction={pause}
        onReady={markReady} onUnavailable={onUnavailable} onGemstoneStatus={readGemstones} />
      {!ready && <ModelPreviewSkeleton />}
    </div>
    {ready && <div className={styles.modelControls}>
      <button type="button" aria-label={rotating ? "Pause rotation" : "Start rotation"} aria-pressed={rotating} disabled={!allowsMotion}
        onClick={() => setAutoRotate(!rotating)}>{rotating ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}</button>
      {controls.map(({ action, text, icon: Icon }) => <button key={action} type="button" aria-label={text} title={text}
        onClick={() => changeView(action)}><Icon size={17} aria-hidden /></button>)}
      {onFullscreen && <button type="button" onClick={onFullscreen} aria-pressed={fullscreen}
        aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen 3D view"}>
        {fullscreen ? <Minimize2 size={17} aria-hidden /> : <Maximize2 size={17} aria-hidden />}
      </button>}
    </div>}
    {ready && Boolean(gemstones.length) && unmapped && <p className={styles.modelCaption}>Some selected stones are unavailable in 3D.</p>}
  </>;
}

type ProductMediaProps = {
  name: string; images: string[]; model: Promise<PresetModel | undefined>; color: string; gemstones: GemstonePreview[];
  pauseRotation?: boolean;
};
type MediaView = number | "model" | "still";

function Gallery({ name, images, model, color, gemstones, pauseRotation }: ProductMediaProps) {
  const asset = use(model);
  const appearance = JSON.stringify([asset?.modelUrl, color, gemstones]);
  const [view, setView] = useState<{ active: MediaView; appearance: string }>({ active: "model", appearance });
  const [failed, setFailed] = useState(false);
  if (view.appearance !== appearance) {
    setView({ active: typeof view.active === "number" && asset?.modelUrl && !failed ? "still" : view.active, appearance });
  }
  const frame = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const [fullAvailable, setFullAvailable] = useState(false);
  const [visible, setVisible] = useState(false);
  const modelUrl = !failed && asset?.modelUrl ? asset.modelUrl : undefined;
  const isStill = view.active === "still" && Boolean(modelUrl);
  const still = usePresetConfiguredImage(!failed && (visible || isStill) ? asset : undefined, color, gemstones, isStill ? 0 : 180);
  useEffect(() => {
    const update = () => {
      setFullAvailable(document.fullscreenEnabled);
      setFull(document.fullscreenElement === frame.current);
    };
    const id = requestAnimationFrame(update);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (frame.current) observer.observe(frame.current);
    document.addEventListener("fullscreenchange", update);
    return () => { cancelAnimationFrame(id); observer.disconnect(); document.removeEventListener("fullscreenchange", update); };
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
  const active = view.active;
  const setActive = (active: MediaView) => setView({ active, appearance });
  const isModel = active === "model" && Boolean(modelUrl);
  const photoIndex = typeof active === "number" ? active : 0;
  const photo = isStill ? still.url : images[photoIndex];
  const label = isStill ? "Configured preview" : "Catalog photograph";
  return <>
    <div className={styles.mediaFrame} ref={frame}>
      {asset && modelUrl && <div className={styles.modelLayer} inert={!isModel}>
        <RingCanvasErrorBoundary fallback={<ModelUnavailable onUnavailable={fallback} />}>
          <Model asset={{ ...asset, modelUrl }} color={color} gemstones={gemstones} onUnavailable={fallback}
            fullscreen={full} onFullscreen={fullAvailable ? toggleFullscreen : undefined} visible={!pauseRotation && isModel && (visible || full)} />
        </RingCanvasErrorBoundary>
      </div>}
      {!isModel && (photo ? <Dialog>
        <DialogTrigger asChild><button type="button" className={styles.imageTrigger} aria-label={`Enlarge ${name} ${label.toLowerCase()}`}>
          <Image key={photo} src={photo} alt={`${name} ${label.toLowerCase()}`} fill unoptimized={isStill}
            onError={isStill ? still.onError : undefined} sizes="(min-width: 960px) 56vw, 100vw"
            className={isStill ? styles.configuredPhoto : styles.heroPhoto} />
          <span className={styles.modelCaption}>{isStill && gemstones.length ? "Configured preview · model-supported settings" : label}</span>
          <span className={styles.enlarge}><Maximize2 size={17} aria-hidden /></span>
        </button></DialogTrigger>
        <DialogContent appearance="customer" className="!max-w-[min(900px,calc(100vw-2rem))] p-4 sm:p-8" aria-describedby={undefined}>
          <DialogTitle>{name}</DialogTitle>
          <div className="relative h-[min(74dvh,740px)]"><Image src={photo} alt={`${name} ${label.toLowerCase()}`} fill unoptimized={isStill}
            sizes="(min-width: 960px) 840px, 90vw" className="object-contain" /></div>
        </DialogContent>
      </Dialog> : isStill && still.loading ? <ModelPreviewSkeleton />
        : <p role="status" className={styles.mediaNotice}>{isStill ? "The configured image is unavailable. Try the 3D view." : "A preview is unavailable for this piece."}</p>)}
    </div>
    <div className={styles.mediaRail} role="group" aria-label="Product views">
      <button type="button" className={styles.modelTab} aria-pressed={isModel} disabled={!modelUrl} onClick={() => setActive("model")}>
        <Box size={18} aria-hidden /> 3D view
      </button>
      {modelUrl && <button type="button" className={styles.stillTab} aria-pressed={isStill} onClick={() => setActive("still")}>
        {still.url ? <Image key={still.url} src={still.url} alt="" width={48} height={48} unoptimized onError={still.onError} /> : <ImageIcon size={17} aria-hidden />}
        <span>Configured image</span>
      </button>}
      {images.map((src, index) => <button key={src} type="button" aria-pressed={!isModel && !isStill && photoIndex === index}
        aria-label={`Photograph ${index + 1}`} onClick={() => setActive(index)}>
        <Image src={src} alt="" width={56} height={56} sizes="56px" />
      </button>)}
      {!modelUrl && Boolean(photo) && <span className={styles.mediaStatus} role="status">3D unavailable. Showing the catalog photograph.</span>}
    </div>
  </>;
}

export const PresetProductMedia = memo(function PresetProductMedia(props: ProductMediaProps) {
  return <section className={styles.media} aria-label={`${props.name} gallery`}>
    <Suspense fallback={<div className={styles.mediaFrame}><ModelPreviewSkeleton /></div>}><Gallery {...props} /></Suspense>
  </section>;
});
