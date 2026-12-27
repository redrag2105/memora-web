"use client";

import { useCallback, useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { StudioRingCanvas } from "@/components/collection/public-ring-canvas";
import { PlacedGemstones } from "@/components/3d/custom-gemstone-layer";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import type { DesignThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";
import type { GemstonePreviewResult } from "@/lib/catalog/gemstone-preview";

type Listener = (blob: Blob | null) => void;
type Job = { id: number; key: string; size: number; scene: DesignThumbnailScene; listeners: Set<Listener> };

const jobs = new Map<string, Job>();
const images = new Map<string, Blob>();
const limitBytes = 6 * 1024 * 1024;
let bytes = 0;
let nextId = 0;
let active: Job | undefined;
let root: Root | undefined;
let host: HTMLDivElement | undefined;
let timeout: ReturnType<typeof setTimeout> | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;
let hasWebGL: boolean | undefined;

function cache(key: string, blob: Blob) {
  while (images.size >= 32 || (images.size && bytes + blob.size > limitBytes)) {
    const oldest = images.keys().next().value!;
    bytes -= images.get(oldest)!.size;
    images.delete(oldest);
  }
  if (blob.size <= limitBytes) {
    images.set(key, blob);
    bytes += blob.size;
  }
}

function RenderThumbnail({ job, finish }: { job: Job; finish: Listener }) {
  const [loaded, setLoaded] = useState<number>();
  const [stoneReady, setStoneReady] = useState<number>();
  const onReady = useCallback(() => setLoaded(job.id), [job.id]);
  const onUnavailable = useCallback(() => finish(null), [finish]);
  const onStones = useCallback((results: GemstonePreviewResult[]) => {
    if (results.length !== job.scene.gemstones.length ||
        (!job.scene.allowUnmappedStones && results.some(({ status }) => status === "unavailable"))) finish(null);
    else setStoneReady(job.id);
  }, [job, finish]);
  const { modelUrl, metalColor, gemstones, anchors, azimuth, fittedProjection, customPlacements } = job.scene;
  useEffect(() => {
    if (job.scene.privateAsset) return () => useLoader.clear(GLTFLoader, modelUrl);
  }, [job.scene.privateAsset, modelUrl]);
  return <RingCanvasErrorBoundary resetKey={String(job.id)} onError={onUnavailable} fallback={null}>
    <StudioRingCanvas modelUrl={modelUrl} metalColor={metalColor} autoRotate={false}
      gemstoneAnchorMetadata={anchors} gemstones={gemstones} onGemstoneStatus={onStones}
      renderSurfaceLayer={customPlacements?.length ? () => <PlacedGemstones placements={customPlacements} metalColor={metalColor} /> : undefined}
      onReady={onReady} onUnavailable={onUnavailable}
      snapshot={{ id: job.id, ready: loaded === job.id && (!gemstones.length || stoneReady === job.id), azimuth, fittedProjection, onCapture: finish }} />
  </RingCanvasErrorBoundary>;
}

function release() {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
}

function finishJob(job: Job, blob: Blob | null) {
  if (active !== job) return;
  clearTimeout(timeout);
  active = undefined;
  jobs.delete(job.key);
  if (blob?.size && job.listeners.size && !job.scene.privateAsset) cache(job.key, blob);
  job.listeners.forEach((listener) => listener(blob));
  queueMicrotask(renderNext);
}

function renderNext() {
  if (active) return;
  clearTimeout(idle);
  const job = Array.from(jobs.values()).find(({ scene }) => scene.fittedProjection) ?? jobs.values().next().value;
  if (!job) {
    if (root) idle = setTimeout(release, 500);
    return;
  }
  active = job;
  if (!root) {
    host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.setAttribute("data-studio-thumbnail-renderer", "");
    Object.assign(host.style, { position: "fixed", right: "100%", top: "0", pointerEvents: "none" });
    document.body.append(host);
    root = createRoot(host);
  }
  if (host) host.style.width = host.style.height = `${job.size}px`;
  const finish = (blob: Blob | null) => finishJob(job, blob);
  timeout = setTimeout(() => finish(null), 12_000);
  root.render(<RenderThumbnail job={job} finish={finish} />);
}

export function renderDesignThumbnail(scene: DesignThumbnailScene, listener: Listener, size: 384 | 768 = 384) {
  const key = `${size}:${scene.key}`;
  const image = images.get(key);
  if (image) {
    images.delete(key);
    images.set(key, image);
    listener(image);
    return () => {};
  }
  if (hasWebGL === undefined) {
    const context = document.createElement("canvas").getContext("webgl2");
    hasWebGL = Boolean(context);
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  if (!hasWebGL) {
    listener(null);
    return () => {};
  }
  let job = jobs.get(key);
  if (!job) {
    job = { id: ++nextId, key, size, scene, listeners: new Set() };
    jobs.set(key, job);
  }
  const request = job;
  request.listeners.add(listener);
  queueMicrotask(renderNext);
  return () => {
    request.listeners.delete(listener);
    if (request.listeners.size || jobs.get(key) !== request) return;
    if (active === request) finishJob(request, null);
    else jobs.delete(key);
  };
}
