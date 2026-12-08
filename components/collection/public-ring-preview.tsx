"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useState } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";

const PublicRingCanvas = dynamic(() => import("./public-ring-canvas").then((module) => module.PublicRingCanvas), {
  ssr: false,
});

const buttonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-ring-primary/25 " +
  "bg-white px-4 py-2 text-sm font-semibold hover:bg-ring-background focus-visible:outline-2 focus-visible:outline-ring-primary";

function PreviewUnavailable() {
  return <p className="text-sm text-ring-primary/80" role="status">The 3D preview is temporarily unavailable.</p>;
}

function OpenRingPreview({ modelUrl, ringName }: { modelUrl: string; ringName: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [rotation, setRotation] = useState(0);
  const onReady = useCallback(() => setStatus((current) => current === "loading" ? "ready" : current), []);
  const onUnavailable = useCallback(() => setStatus("unavailable"), []);

  useEffect(() => {
    if (status !== "loading") return;
    const timeout = window.setTimeout(onUnavailable, 15_000);
    return () => window.clearTimeout(timeout);
  }, [onUnavailable, status]);

  if (status === "unavailable") return <PreviewUnavailable />;

  return (
    <RingCanvasErrorBoundary fallback={<PreviewUnavailable />}>
      <div className="overflow-hidden rounded-xl border border-ring-primary/15 bg-ring-background/80">
        <div className="relative h-60 sm:h-80">
          <div className="absolute inset-0" role="img" aria-label={`3D preview of ${ringName}`}>
            <PublicRingCanvas modelUrl={modelUrl} rotation={rotation} onReady={onReady} onUnavailable={onUnavailable} />
          </div>
          {status === "loading" && (
            <p className="absolute inset-0 grid place-items-center bg-ring-background text-sm" role="status">
              Loading 3D preview…
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-ring-primary/15 px-3 py-2">
          <button
            type="button"
            className={`${buttonClass} disabled:opacity-50`}
            disabled={status !== "ready"}
            onClick={() => setRotation((angle) => angle - Math.PI / 6)}
          >
            <RotateCcw size={16} aria-hidden /> Rotate left
          </button>
          <button
            type="button"
            className={`${buttonClass} disabled:opacity-50`}
            disabled={status !== "ready"}
            onClick={() => setRotation((angle) => angle + Math.PI / 6)}
          >
            <RotateCw size={16} aria-hidden /> Rotate right
          </button>
        </div>
      </div>
    </RingCanvasErrorBoundary>
  );
}

export function PublicRingPreview({ modelUrl, ringName }: { modelUrl: string; ringName: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div className="mt-5">
      <button type="button" className={buttonClass} onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id}>
        {open ? "Hide 3D preview" : "View in 3D"}
      </button>
      <div id={id} hidden={!open} className="mt-3">
        {open && <OpenRingPreview modelUrl={modelUrl} ringName={ringName} />}
      </div>
    </div>
  );
}
