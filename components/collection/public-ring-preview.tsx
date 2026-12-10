"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { Button } from "@/components/ui/button";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";

const PublicRingCanvas = dynamic(() => import("./public-ring-canvas").then((module) => module.PublicRingCanvas), { ssr: false });
const frameClass = "relative isolate m-0 flex min-h-[23rem] flex-col justify-end overflow-hidden bg-[radial-gradient(ellipse_at_52%_37%,#f6eee0,#ded2be_58%,#baab91)] p-5 sm:min-h-[28rem] sm:p-8 lg:h-full lg:min-h-[34rem]";

function PreviewCaption({ onRotate }: { onRotate?: (delta: number) => void }) {
  return <figcaption className="relative z-10 flex flex-wrap items-center justify-between gap-3">
    <span className="text-sm font-medium text-ring-primary">Base ring preview</span>
    <div aria-label="Rotate the model" className="flex gap-2">
      <Button type="button" variant="customer-secondary" size="customer-icon" aria-label="Rotate left" disabled={!onRotate}
        onClick={() => onRotate?.(-Math.PI / 6)}><RotateCcw aria-hidden /></Button>
      <Button type="button" variant="customer-secondary" size="customer-icon" aria-label="Rotate right" disabled={!onRotate}
        onClick={() => onRotate?.(Math.PI / 6)}><RotateCw aria-hidden /></Button>
    </div>
  </figcaption>;
}

export function PublicRingPreviewLoading() {
  return <figure className={frameClass}>
    <ModelPreviewSkeleton small />
    <PreviewCaption />
  </figure>;
}

export function PublicRingPreview({ modelUrl, ringName, metalColor, showGemstones, fallback }: {
  modelUrl: string; ringName: string; metalColor: string; showGemstones: boolean; fallback: ReactNode;
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [rotation, setRotation] = useState(0);
  const onReady = useCallback(() => setStatus((current) => current === "loading" ? "ready" : current), []);
  const onUnavailable = useCallback(() => setStatus("unavailable"), []);
  useEffect(() => {
    if (status !== "loading") return;
    const timeout = window.setTimeout(onUnavailable, 15_000);
    return () => window.clearTimeout(timeout);
  }, [onUnavailable, status]);
  if (status === "unavailable") return fallback;

  return <RingCanvasErrorBoundary fallback={fallback}>
    <figure className={frameClass}>
      <div className="absolute inset-0 [&_canvas]:touch-none!" data-lenis-prevent-wheel role="img" aria-label={`3D base model of ${ringName}. Drag to rotate, scroll or pinch to zoom.`}>
        <PublicRingCanvas modelUrl={modelUrl} metalColor={metalColor} showGemstones={showGemstones}
          rotation={rotation} onReady={onReady} onUnavailable={onUnavailable} />
      </div>
      {status === "loading" && <ModelPreviewSkeleton small />}
      <PreviewCaption onRotate={status === "ready" ? (delta) => setRotation((angle) => angle + delta) : undefined} />
    </figure>
  </RingCanvasErrorBoundary>;
}
