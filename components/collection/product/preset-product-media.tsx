"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Box, Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import { Suspense, use, useCallback, useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import type { GemstonePreview, GemstonePreviewResult } from "@/lib/catalog/gemstone-preview";
import type { StudioRing } from "@/lib/catalog/studio-retail";
import styles from "./preset-product.module.css";

const RingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then((m) => m.StudioRingCanvas), { ssr: false });
export type PresetModel = Pick<StudioRing, "modelUrl" | "gemstoneAnchorMetadata">;

function ModelUnavailable({ onUnavailable }: { onUnavailable: () => void }) {
  useEffect(onUnavailable, [onUnavailable]);
  return <p className={styles.mediaNotice} role="status">3D is unavailable for this piece.</p>;
}

function Model({ model, color, gemstones, onUnavailable }: {
  model: Promise<PresetModel | undefined>; color: string; gemstones: GemstonePreview[]; onUnavailable: () => void;
}) {
  const asset = use(model);
  const [ready, setReady] = useState(false);
  const [command, setCommand] = useState<StudioViewCommand>();
  const [unmapped, setUnmapped] = useState(false);
  const markReady = useCallback(() => setReady(true), []);
  const readGemstones = useCallback((results: GemstonePreviewResult[]) => {
    setUnmapped(results.some(({ status }) => status === "unavailable"));
  }, []);
  if (!asset?.modelUrl) return <ModelUnavailable onUnavailable={onUnavailable} />;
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
        if (action) { event.preventDefault(); setCommand({ action }); }
      }}>
      <RingCanvas modelUrl={asset.modelUrl} gemstoneAnchorMetadata={asset.gemstoneAnchorMetadata}
        metalColor={color} gemstones={gemstones} pageScroll autoRotate={false} command={command}
        onReady={markReady} onUnavailable={onUnavailable} onGemstoneStatus={readGemstones} />
      {!ready && <ModelPreviewSkeleton />}
    </div>
    {ready && <div className={styles.modelControls}>
      {controls.map(({ action, text, icon: Icon }) => <button key={action} type="button" aria-label={text} title={text}
        onClick={() => setCommand({ action })}><Icon size={17} aria-hidden /></button>)}
    </div>}
    {ready && Boolean(gemstones.length) && unmapped && <p className={styles.modelCaption}>Some selected stones are unavailable in 3D.</p>}
  </>;
}

export function PresetProductMedia({ name, images, model, color, gemstones }: {
  name: string; images: string[]; model: Promise<PresetModel | undefined>; color: string; gemstones: GemstonePreview[];
}) {
  const [active, setActive] = useState<number | "model">(images.length ? 0 : "model");
  const [failed, setFailed] = useState(false);
  const fallback = useCallback(() => setFailed(true), []);
  const isModel = active === "model" && !failed;
  const photo = images[typeof active === "number" ? active : 0];
  return <section className={styles.media} aria-label={`${name} gallery`}>
    <div className={styles.mediaFrame}>
      {isModel ? <RingCanvasErrorBoundary fallback={<ModelUnavailable onUnavailable={fallback} />}>
        <Suspense fallback={<ModelPreviewSkeleton />}><Model model={model} color={color} gemstones={gemstones} onUnavailable={fallback} /></Suspense>
      </RingCanvasErrorBoundary> : photo ? <Dialog>
        <DialogTrigger asChild><button type="button" className={styles.imageTrigger} aria-label={`Enlarge ${name} photograph`}>
          <Image key={photo} src={photo} alt={`${name} collection photograph`} fill priority={active === 0}
            sizes="(min-width: 960px) 56vw, 100vw" className={styles.heroPhoto} />
          <span className={styles.modelCaption}>Catalog photograph</span>
          <span className={styles.enlarge}><Maximize2 size={17} aria-hidden /></span>
        </button></DialogTrigger>
        <DialogContent appearance="customer" className="!max-w-[min(900px,calc(100vw-2rem))] p-4 sm:p-8" aria-describedby={undefined}>
          <DialogTitle>{name}</DialogTitle>
          <div className="relative h-[min(74dvh,740px)]"><Image src={photo} alt={`${name} collection photograph`} fill
            sizes="(min-width: 960px) 840px, 90vw" className="object-contain" /></div>
        </DialogContent>
      </Dialog> : <p role="status" className={styles.mediaNotice}>A preview is unavailable for this piece.</p>}
    </div>
    <div className={styles.mediaRail} role="group" aria-label="Product views">
      {images.map((src, index) => <button key={src} type="button" aria-pressed={active === index || (failed && active === "model" && index === 0)}
        aria-label={`Photograph ${index + 1}`} onClick={() => setActive(index)}>
        <Image src={src} alt="" width={56} height={56} sizes="56px" />
      </button>)}
      <button type="button" className={styles.modelTab} aria-pressed={isModel} disabled={failed} onClick={() => setActive("model")}>
        <Box size={18} aria-hidden /> 3D view
      </button>
      {failed && Boolean(photo) && <span className={styles.mediaStatus} role="status">3D unavailable. Showing the catalog photograph.</span>}
    </div>
  </section>;
}
