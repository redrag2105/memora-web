"use client";

import { useCallback, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { StudioRingCanvas } from "@/components/collection/public-ring-canvas";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import type { DesignThumbnailScene } from "@/lib/catalog/design-thumbnail-scene";
import type { GemstonePreviewResult } from "@/lib/catalog/gemstone-preview";

type Listener = (blob: Blob | null) => void;
type Job = { id: number; scene: DesignThumbnailScene; listeners: Set<Listener> };

const jobs = new Map<string, Job>();
const images = new Map<string, Blob>();
const size = 384;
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
    if (results.length !== job.scene.gemstones.length || results.some(({ status }) => status === "unavailable")) finish(null);
    else setStoneReady(job.id);
  }, [job, finish]);
  const { modelUrl, metalColor, gemstones, anchors } = job.scene;
  return <RingCanvasErrorBoundary resetKey={String(job.id)} onError={onUnavailable} fallback={null}>
    <StudioRingCanvas modelUrl={modelUrl} metalColor={metalColor} autoRotate={false}
      gemstoneAnchorMetadata={anchors} gemstones={gemstones} onGemstoneStatus={onStones}
      onReady={onReady} onUnavailable={onUnavailable}
      snapshot={{ id: job.id, ready: loaded === job.id && (!gemstones.length || stoneReady === job.id), onCapture: finish }} />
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
  jobs.delete(job.scene.key);
  if (blob?.size && job.listeners.size) cache(job.scene.key, blob);
  job.listeners.forEach((listener) => listener(blob));
  queueMicrotask(renderNext);
}

function renderNext() {
  if (active) return;
  clearTimeout(idle);
  const job = jobs.values().next().value;
  if (!job) {
    if (root) idle = setTimeout(release, 500);
    return;
  }
  active = job;
  if (!root) {
    host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.setAttribute("data-studio-thumbnail-renderer", "");
    Object.assign(host.style, { position: "fixed", left: `-${size + 1}px`, top: "0", width: `${size}px`, height: `${size}px`, pointerEvents: "none" });
    document.body.append(host);
    root = createRoot(host);
  }
  const finish = (blob: Blob | null) => finishJob(job, blob);
  timeout = setTimeout(() => finish(null), 12_000);
  root.render(<RenderThumbnail job={job} finish={finish} />);
}

export function renderDesignThumbnail(scene: DesignThumbnailScene, listener: Listener) {
  const image = images.get(scene.key);
  if (image) {
    images.delete(scene.key);
    images.set(scene.key, image);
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
  let job = jobs.get(scene.key);
  if (!job) {
    job = { id: ++nextId, scene, listeners: new Set() };
    jobs.set(scene.key, job);
  }
  const request = job;
  request.listeners.add(listener);
  queueMicrotask(renderNext);
  return () => {
    request.listeners.delete(listener);
    if (request.listeners.size || jobs.get(scene.key) !== request) return;
    if (active === request) finishJob(request, null);
    else jobs.delete(scene.key);
  };
}
