"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Orbit, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { z } from "zod";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import { StudioModelLoading } from "@/components/shop-3d/studio-model-loading";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { gemstoneAnchorSchema, type GemstonePreview, type GemstonePreviewStatus } from "@/lib/catalog/gemstone-preview";
import type { StudioRing } from "@/lib/catalog/studio-retail";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

gsap.registerPlugin(useGSAP);
const StudioRingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) => StudioRingCanvas), { ssr: false });
const modelResponse = z.object({ modelUrl: z.url(), gemstoneAnchors: z.array(gemstoneAnchorSchema).optional() });
const keyboardOrbit = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const;

function PreviewMessage({ children }: { children: string }) {
  return <p role="status" className="absolute inset-0 grid place-items-center px-5 text-center text-sm text-shop-muted">{children}</p>;
}

export function StudioProductStage({ ringId, ring, saved, name, material, gemstones }: {
  ringId: string;
  ring?: StudioRing;
  saved: boolean;
  name: string;
  material?: string;
  gemstones?: readonly GemstonePreview[];
}) {
  const model = useCatalogRequest(ring && (!ring.modelUrl || ring.gemstoneAnchors === undefined)
    ? `/api/catalog/studio?ring=${ring.templateId}&part=model` : undefined);
  const assetData = useMemo(() => modelResponse.safeParse(model.data).data, [model.data]);
  const modelUrl = ring?.modelUrl ?? assetData?.modelUrl;
  const gemstoneAnchors = ring?.gemstoneAnchors ?? (assetData?.modelUrl === modelUrl ? assetData?.gemstoneAnchors : undefined);
  const [asset, setAsset] = useState<{ url?: string; status: "ready" | "failed" }>();
  const [gemstoneResult, setGemstoneResult] = useState<{ key: object; results: { slotNumber: number; status: GemstonePreviewStatus }[] }>();
  const [autoRotate, setAutoRotate] = useState(false);
  const [command, setCommand] = useState<StudioViewCommand>();
  const preview = useRef<HTMLDivElement>(null);
  const ready = Boolean(modelUrl && asset?.url === modelUrl && asset?.status === "ready");
  const failed = Boolean(modelUrl && asset?.url === modelUrl && asset?.status === "failed");
  const onReady = useCallback(() => setAsset({ url: modelUrl, status: "ready" }), [modelUrl]);
  const onUnavailable = useCallback(() => setAsset({ url: modelUrl, status: "failed" }), [modelUrl]);
  const gemstoneKey = useMemo(() => ({ gemstones, modelUrl, gemstoneAnchors }), [gemstones, modelUrl, gemstoneAnchors]);
  const onGemstoneStatus = useCallback((results: NonNullable<typeof gemstoneResult>["results"]) =>
    setGemstoneResult({ key: gemstoneKey, results }), [gemstoneKey]);
  const results = gemstoneResult?.key === gemstoneKey ? gemstoneResult.results : [];
  const visible = gemstones?.filter(({ slotNumber }) => results.some((result) => result.slotNumber === slotNumber && result.status !== "unavailable")) ?? [];
  const missing = results.some(({ status }) => status === "unavailable");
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

  const controls = [
    { label: "Zoom in", Icon: ZoomIn, action: "in" },
    { label: "Zoom out", Icon: ZoomOut, action: "out" },
    { label: "Reset view", Icon: RotateCcw, action: "reset" },
  ] as const;
  const controlClass = "grid size-11 shrink-0 place-items-center border border-ring-primary/20 bg-ring-background/65 transition-colors enabled:hover:bg-ring-background disabled:opacity-40 aria-pressed:bg-ring-primary aria-pressed:text-ring-background motion-reduce:transition-none";
  return <figure aria-label={`3D product stage for ${name}`} className="m-0 flex min-h-0 min-w-0 flex-col">
    <div className="relative h-[clamp(10.5rem,27dvh,23rem)] min-h-0 min-w-0 min-[768px]:[@media(min-height:560px)]:h-auto min-[768px]:[@media(min-height:560px)]:flex-1">
      {!modelUrl && model.loading ? <StudioModelLoading forceShow /> : !modelUrl ? <PreviewMessage>
        {saved ? "This saved ring has no 3D preview in Studio." : "The 3D preview is currently unavailable."}
      </PreviewMessage> : failed ? <PreviewMessage>The 3D preview could not load.</PreviewMessage> :
        <RingCanvasErrorBoundary resetKey={ringId} fallback={<PreviewMessage>The 3D preview could not load.</PreviewMessage>}>
          <div ref={preview} role="group" aria-label={`3D preview of ${name}. Use arrow keys to rotate.`}
            tabIndex={ready ? 0 : undefined} className="absolute inset-0 cursor-grab active:cursor-grabbing focus-visible:outline-offset-[-3px]"
            onKeyDown={(event) => {
              const action = keyboardOrbit[event.key as keyof typeof keyboardOrbit];
              if (!action || !ready) return;
              event.preventDefault();
              setCommand({ action });
            }}>
            <StudioRingCanvas modelUrl={modelUrl} metalColor={metalPreviewColor(material ?? "")} command={command}
              autoRotate={autoRotate} onReady={onReady} onUnavailable={onUnavailable}
              gemstoneAnchors={gemstoneAnchors} gemstones={gemstones} onGemstoneStatus={onGemstoneStatus} />
          </div>
          {!ready && <StudioModelLoading forceShow />}
        </RingCanvasErrorBoundary>}
    </div>
    <figcaption className="shrink-0 px-4 pt-2 pb-4 text-center sm:px-6 min-[768px]:pb-7">
      <h1 className="mx-auto max-w-[20ch] wrap-anywhere font-serif text-[clamp(1.6rem,2.55vw,3.35rem)] leading-[1.02]">{name}</h1>
      <div role="group" aria-label="3D view controls" className="mt-3 flex justify-center gap-1.5 sm:mt-4">
        {controls.map(({ label, Icon, action }) => <button key={action} type="button" className={controlClass} disabled={!ready}
          title={label} aria-label={label} onClick={() => setCommand({ action })}>
          <Icon size={17} aria-hidden />
        </button>)}
        <button type="button" className={controlClass} disabled={!ready} aria-pressed={autoRotate} title="Auto-rotate" aria-label="Auto-rotate"
          onClick={() => setAutoRotate((value) => !value)}><Orbit size={17} aria-hidden /></button>
      </div>
      <p role="status" className="mt-2 flex min-h-8 flex-col justify-center text-xs leading-4 text-shop-muted">
        {ready && visible.length > 0 ? <>
          <span>{visible.length === 1 ? `${visible[0].name} · Position ${visible[0].slotNumber}`
            : `${visible.length} gemstones · Positions ${visible.map(({ slotNumber }) => slotNumber).join(", ")}`}</span>
          <span>{results.some(({ status }) => status === "scaled") ? "Preview scaled to fit · Drag to rotate" : "Illustrative gemstone preview · Drag to rotate"}</span>
        </> : <>
          <span>Base ring preview{ready ? " · Drag to rotate" : ""}</span>
        </>}
        {ready && missing && !model.loading && <span>3D preview unavailable for {visible.length ? "some" : "the selected"} gemstones.</span>}
      </p>
    </figcaption>
  </figure>;
}
