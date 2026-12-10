"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Orbit, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import type { EngravingPreviewResult } from "@/components/3d/studio-engraving";
import { StudioModelLoading } from "@/components/shop-3d/studio-model-loading";
import { buttonVariants } from "@/components/ui/button";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import type { GemstonePreview, GemstonePreviewResult } from "@/lib/catalog/gemstone-preview";
import type { StudioEngravingPreview } from "@/lib/catalog/studio-engraving";
import { studioAssetSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { needsStudioAsset, studioModelResource, type StudioModelAsset } from "@/lib/catalog/studio-model-resource";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

gsap.registerPlugin(useGSAP);
const StudioRingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) => StudioRingCanvas), { ssr: false });
const keyboardOrbit = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const;

function PreviewMessage({ children }: { children: string }) {
  return <p role="status" className="absolute inset-0 grid place-items-center px-5 text-center text-sm text-shop-muted">{children}</p>;
}

export function StudioProductStage({ ringId, ring, saved, name, material, gemstones, engraving }: {
  ringId: string;
  ring?: StudioRing;
  saved: boolean;
  name: string;
  material?: string;
  gemstones?: readonly GemstonePreview[];
  engraving?: StudioEngravingPreview;
}) {
  const endpoint = ring ? `/api/catalog/studio?ring=${ring.templateId}&part=model` : undefined;
  const model = useCatalogRequest(ring && needsStudioAsset(ring) ? endpoint : undefined);
  const assetData = useMemo(() => studioAssetSchema.safeParse(model.data).data, [model.data]);
  const requestKey = JSON.stringify([ringId, ring?.modelUrl, ring?.mappingVersion]);
  const [retry, setRetry] = useState<{ key: string; attempt: number; asset?: StudioModelAsset; pending?: AbortSignal }>();
  const retryState = retry?.key === requestKey ? retry : undefined;
  const attempt = retryState?.attempt ?? 0;
  const retrying = retryState?.pending && !retryState.pending.aborted;
  const { modelUrl, mappingVersion, gemstoneAnchorMetadata } = studioModelResource(ring, retryState?.asset ?? assetData) ?? {};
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
  const artwork = engraving?.status === "ready" ? engraving.artwork : undefined;
  const engravingKey = useMemo(() => ({ ringId, modelUrl, mappingVersion, attempt, artwork }), [ringId, modelUrl, mappingVersion, attempt, artwork]);
  const onEngravingStatus = useCallback((result: EngravingPreviewResult) => setEngravingResult({ key: engravingKey, result }), [engravingKey]);
  const engravingStatus = engravingResult?.key === engravingKey ? engravingResult.result : undefined;
  const results = ready && gemstoneResult?.key === gemstoneKey ? gemstoneResult.results : [];
  const visible = gemstones?.filter(({ slotNumber }) => results.some((result) => result.slotNumber === slotNumber && result.status !== "unavailable")) ?? [];
  const missing = results.some(({ status }) => status === "unavailable");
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

  const controls = [
    { label: "Zoom in", Icon: ZoomIn, action: "in" },
    { label: "Zoom out", Icon: ZoomOut, action: "out" },
    { label: "Reset view", Icon: RotateCcw, action: "reset" },
  ] as const;
  const controlClass = buttonVariants({ variant: "customer-icon", size: "customer-icon", className: "border-customer-border/45 bg-customer-surface/65" });
  return <figure id="studio-3d-preview" aria-label={`3D product stage for ${name}`} data-preview-diagnostics={debug}
    data-engraving-diagnostic={process.env.NODE_ENV === "development" && engravingStatus?.status === "unavailable" ? engravingStatus.reason : undefined}
    className="m-0 flex min-h-0 min-w-0 scroll-mt-3 flex-col">
    <div className="relative h-[clamp(10.5rem,27dvh,23rem)] min-h-0 min-w-0 min-[768px]:[@media(min-height:560px)]:h-auto min-[768px]:[@media(min-height:560px)]:flex-1">
      {retrying || (!modelUrl && model.loading) ? <StudioModelLoading forceShow /> : modelFailed ?
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-5 text-center">
          <p role="status" className="text-sm text-shop-muted">The 3D preview could not load.</p>
          <button type="button" className={buttonVariants({ variant: "customer-tertiary", size: "customer" })}
            onClick={() => void retryModel()}>Retry 3D preview</button>
        </div> : !modelUrl ? <PreviewMessage>
        {saved ? "This saved ring has no 3D preview in Studio." : "The 3D preview is currently unavailable."}
      </PreviewMessage> :
        <RingCanvasErrorBoundary key={attempt} resetKey={modelUrl} onError={onUnavailable}
          fallback={<PreviewMessage>The 3D preview could not load.</PreviewMessage>}>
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
              gemstoneAnchorMetadata={gemstoneAnchorMetadata} gemstones={gemstones} onGemstoneStatus={onGemstoneStatus}
              artwork={artwork} engravingKind={engraving?.kind} ringId={ringId}
              templateCode={ring?.templateCode} onEngravingStatus={onEngravingStatus} />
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
      <p role="status" className="mt-2 flex min-h-16 flex-col justify-center text-xs leading-4 text-shop-muted">
        {ready && visible.length > 0 ? <>
          <span>{visible.length === 1 ? `${visible[0].name} · Position ${visible[0].slotNumber}`
            : `${visible.length} gemstones · Positions ${visible.map(({ slotNumber }) => slotNumber).join(", ")}`}</span>
          <span>{results.some(({ status }) => status === "scaled") ? "Preview scaled to fit · Drag to rotate" : "Illustrative gemstone preview · Drag to rotate"}</span>
        </> : <>
          <span>Base ring preview{ready ? " · Drag to rotate" : ""}</span>
        </>}
        {ready && Boolean(gemstones?.length) && !results.length && <span>Applying gemstone preview…</span>}
        {ready && missing && !model.loading && <span>{visible.length ? "3D preview unavailable for some selected gemstones."
          : gemstones?.length === 1 ? "3D preview unavailable for this gemstone." : "3D preview unavailable for the selected gemstones."}</span>}
        {ready && engraving && <span>{engravingStatus?.status === "shown" && artwork ? `${artwork.kind === "soundwave" ? "SoundWave" : "Fingerprint"} · ${artwork.name} · Illustrative engraving`
          : engravingStatus?.status === "unavailable" ? (engravingStatus.retained ? "Could not update engraving. Showing the previous preview."
            : "3D engraving preview unavailable for this design.")
            : engraving.status === "unavailable" ? "Selected engraving sample unavailable." : "Updating engraving preview…"}</span>}
      </p>
    </figcaption>
  </figure>;
}
