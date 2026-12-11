"use client";

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { memoryArReadiness, type MemoryArScan } from "@/lib/memory-recipient";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { webArQaTargetPath, type WebArQaTarget } from "@/lib/webar-qa-fixtures";
import type { z } from "zod";
import { MemoryLensEntry, MemoryLensStatus, MemoryLensViewport, type LensPoint, type LensStatus } from "./memory-lens-view";
import styles from "./memory-lens.module.css";

type WorkerResponse = { kind: "ready" | "unavailable" } | { kind: "frame"; corners?: LensPoint[] };
type FixtureScan = { expiresAt: number; fixture: WebArQaTarget; slow: boolean };
type LensScan = MemoryArScan | FixtureScan;
const recipientEndpoint = "/api/memory/invitation";

function readScanner(scan: LensScan, endpoint: string, view: "ar-status" | "ar-access" | "ar-target", signal: AbortSignal) {
  const options = { cache: "no-store", redirect: "error", signal } as const;
  if ("fixture" in scan) {
    const delay = scan.slow && view === "ar-target" ? "&delay=1" : "";
    return fetch(`${webArQaTargetPath(scan.fixture)}?view=${view}${delay}`, { ...options, credentials: "omit" });
  }
  const url = `${endpoint}${endpoint.includes("?") ? "&" : "?"}view=${view}`;
  return fetch(url, { ...options, credentials: "same-origin", headers: { "X-Memory-AR-View": scan.view } });
}

function CameraScan({ scan, release, expired, endpoint, onReopen, onAccessChanged }: {
  scan: LensScan; release: RefObject<(() => void) | null>; expired: boolean;
  endpoint: string;
  onReopen: () => void; onAccessChanged: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [run, setRun] = useState(0);
  const [status, setStatus] = useState<LensStatus>("preparing");
  const [corners, setCorners] = useState<LensPoint[]>();
  const [aspect, setAspect] = useState(4 / 3);
  const loseAccess = useEffectEvent(onAccessChanged);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const camera = video.current;
    let worker: Worker | undefined;
    let stream: MediaStream | undefined;
    let nextFrame: number | undefined;
    let expiry: number | undefined;
    let timeout: number | undefined;
    let hits = 0;
    let openingCamera = false;
    let last: LensPoint[] | undefined;
    let displayedAspect = 0;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    function stop() {
      if (signal.aborted) return;
      controller.abort();
      window.clearTimeout(nextFrame);
      window.clearTimeout(expiry);
      window.clearTimeout(timeout);
      worker?.terminate();
      stream?.getTracks().forEach((track) => track.stop());
      if (camera) camera.srcObject = null;
    }
    release.current = stop;
    function fail(reason: LensStatus) {
      if (signal.aborted) return;
      stop();
      setCorners(undefined);
      setStatus(reason);
    }
    function complete() {
      if (signal.aborted) return;
      if (Date.now() >= scan.expiresAt) { fail("expired"); return; }
      stop();
      setCorners(undefined);
      setStatus("complete");
    }
    function capture() {
      if (signal.aborted || !camera || !context) return;
      if (!camera.videoWidth || camera.readyState < 2) {
        nextFrame = window.setTimeout(capture, 140);
        return;
      }
      const scale = Math.min(1, 640 / Math.max(camera.videoWidth, camera.videoHeight));
      const width = Math.round(camera.videoWidth * scale), height = Math.round(camera.videoHeight * scale);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const nextAspect = camera.videoWidth / camera.videoHeight;
      if (nextAspect !== displayedAspect) { displayedAspect = nextAspect; setAspect(nextAspect); }
      context.drawImage(camera, 0, 0, width, height);
      const frame = context.getImageData(0, 0, width, height);
      worker?.postMessage({ kind: "frame", frame }, [frame.data.buffer]);
    }
    async function openCamera() {
      if (signal.aborted || !camera || openingCamera || stream) return;
      if (Date.now() >= scan.expiresAt) { fail("expired"); return; }
      openingCamera = true;
      window.clearTimeout(timeout);
      setStatus("permission");
      try {
        const available = await navigator.mediaDevices.getUserMedia({ audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 960 }, height: { ideal: 720 } } });
        if (signal.aborted) { available.getTracks().forEach((track) => track.stop()); return; }
        stream = available;
        stream.getVideoTracks().forEach((track) => track.addEventListener("ended", () => fail("camera"), { once: true }));
        camera.srcObject = stream;
        timeout = window.setTimeout(() => fail("camera"), 10_000);
        await camera.play();
        if (signal.aborted) return;
        setStatus("scanning");
        window.clearTimeout(timeout);
        timeout = window.setTimeout(() => fail("unrecognized"), 35_000);
        capture();
      } catch (error) {
        fail(error instanceof DOMException && ["NotAllowedError", "SecurityError"].includes(error.name) ? "denied" : "camera");
      }
    }
    async function prepare() {
      if (Date.now() >= scan.expiresAt) { fail("expired"); return; }
      if (!navigator.mediaDevices?.getUserMedia || !context || typeof Worker === "undefined" || typeof createImageBitmap !== "function") {
        fail("unsupported");
        return;
      }
      expiry = window.setTimeout(() => fail("expired"), Math.max(0, scan.expiresAt - Date.now()));
      timeout = window.setTimeout(() => fail("unavailable"), 25_000);
      try {
        const response = await readScanner(scan, endpoint, "ar-target", signal);
        if (!response.ok || response.headers.get("Content-Type") !== "image/png") {
          if ([401, 403, 410].includes(response.status)) {
            fail("access");
            loseAccess();
          } else fail("unavailable");
          return;
        }
        const reference = await createImageBitmap(await response.blob());
        try {
          signal.throwIfAborted();
          const scale = Math.min(2, 720 / Math.max(reference.width, reference.height));
          canvas.width = Math.max(1, Math.round(reference.width * scale));
          canvas.height = Math.max(1, Math.round(reference.height * scale));
          context.drawImage(reference, 0, 0, canvas.width, canvas.height);
        } finally { reference.close(); }
        const frame = context.getImageData(0, 0, canvas.width, canvas.height);
        worker = new Worker(new URL("./memory-ar.worker.ts", import.meta.url));
        worker.onerror = () => fail("unavailable");
        worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
          if (signal.aborted) return;
          if (data.kind === "ready") void openCamera();
          if (data.kind === "unavailable") fail("unavailable");
          if (data.kind !== "frame") return;
          const next = data.corners;
          const previous = last;
          const stable = previous && next?.every((point, index) => Math.hypot(point.x - previous[index].x, point.y - previous[index].y) < 0.1);
          hits = stable ? hits + 1 : next ? 1 : 0;
          last = next;
          if (hits >= 2) {
            window.clearTimeout(timeout);
            worker?.terminate();
            worker = undefined;
            if (prefersReducedMotion()) complete();
            else {
              setCorners(next);
              setStatus("matched");
              timeout = window.setTimeout(complete, 340);
            }
            return;
          }
          nextFrame = window.setTimeout(capture, 150);
        };
        worker.postMessage({ kind: "reference", frame }, [frame.data.buffer]);
      } catch { fail("unavailable"); }
    }
    const hide = () => { if (document.hidden) fail("camera"); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    void prepare();
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      if (release.current === stop) release.current = null;
      stop();
    };
  }, [run, scan, release, endpoint]);

  const current = expired ? "expired" : status;
  const retry = ["camera", "denied", "unrecognized", "unavailable"].includes(current) ? () => {
    if (Date.now() >= scan.expiresAt) return;
    setStatus("preparing");
    setRun((previous) => previous + 1);
  } : undefined;
  return <>
    <MemoryLensViewport video={video} aspect={aspect} status={current} corners={corners} />
    <MemoryLensStatus status={current} retry={retry} reopen={onReopen}
      detail={current === "complete" && !("fixture" in scan) ? "The 3D preview is unavailable." : undefined} />
  </>;
}

export function MemoryArScanner({ scan, endpoint = recipientEndpoint, onReopen }: {
  scan: LensScan; onReopen: (view?: string) => void;
  endpoint?: string;
}) {
  const [open, setOpen] = useState(false);
  const [expired, setExpired] = useState(false);
  const [availability, setAvailability] = useState<"checking" | "access" | "unavailable" | z.output<typeof memoryArReadiness>>("checking");
  const release = useRef<(() => void) | null>(null);
  function revalidateMemory() {
    release.current?.();
    setOpen(false);
    onReopen("view" in scan ? scan.view : undefined);
  }
  const accessChanged = useEffectEvent(revalidateMemory);
  const reopen = () => {
    release.current?.();
    setOpen(false);
    onReopen("view" in scan && Date.now() < scan.expiresAt ? scan.view : undefined);
  };
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      release.current?.();
      setExpired(true);
    }, Math.max(0, scan.expiresAt - Date.now()));
    readScanner(scan, endpoint, "ar-status", controller.signal).then(async (response) => {
      const status = response.ok ? memoryArReadiness.safeParse((await response.json()).status).data : undefined;
      if (!controller.signal.aborted) setAvailability(status ?? ([401, 403].includes(response.status) ? "access" : "unavailable"));
    }).catch(() => { if (!controller.signal.aborted) setAvailability("unavailable"); });
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [endpoint, scan]);
  useEffect(() => {
    if (!open || expired) return;
    const controller = new AbortController();
    let timer: number;
    let failures = 0;
    const check = async () => {
      if (controller.signal.aborted || document.hidden || Date.now() >= scan.expiresAt) return;
      try {
        const response = await readScanner(scan, endpoint, "ar-access", AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]));
        controller.signal.throwIfAborted();
        if (Date.now() >= scan.expiresAt) return;
        // A missing binding can have several causes. Ask the ordinary Memory flow for its current state.
        if ([401, 403, 404, 410].includes(response.status)) { accessChanged(); return; }
        if (!response.ok || (await response.json()).status !== "ready") throw new Error("Access check unavailable");
        failures = 0;
      } catch {
        if (controller.signal.aborted) return;
        if (++failures >= 2) { accessChanged(); return; }
      }
      if (!controller.signal.aborted) timer = window.setTimeout(check, failures ? 10_000 : 30_000);
    };
    timer = window.setTimeout(check, 30_000);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [endpoint, open, expired, scan]);
  if (availability === "checking" && !expired) return <MemoryLensEntry checking />;
  if (!open && (expired || availability !== "ready")) {
    const text = {
      missing: "Scanning is unavailable for this memory.",
      pending: "Scanning is still getting ready.",
      quality: "This engraving cannot be scanned reliably.",
      invalid: "Scanning is unavailable for this ring.",
      expired: "Scanner link expired. Reopen the memory for a fresh link.",
      access: "Scanner access changed. Reopen the memory to check access.",
      unavailable: "Scanner unavailable. Reopen the memory to try again.",
      checking: "Checking scanner availability…",
      ready: "",
    };
    return <div className="mb-3 flex flex-wrap items-center gap-x-3">
      <p className="text-sm" role="status">{text[expired ? "expired" : availability]}</p>
      {(expired || ["expired", "access", "unavailable"].includes(availability)) &&
        <Button variant="customer-tertiary" size="customer" onClick={reopen}>Reopen memory</Button>}
    </div>;
  }
  return <Dialog open={open} onOpenChange={(next) => {
    if (next && (availability !== "ready" || Date.now() >= scan.expiresAt)) return;
    if (!next) release.current?.();
    setOpen(next);
  }}>
    <MemoryLensEntry />
    <DialogContent appearance="customer" showCloseButton={false} overlayClassName="bg-black/65"
      className={`${styles.dialog} duration-250 data-closed:duration-180`}>
      <header className={`${styles.header} flex min-w-0 items-center justify-between gap-2 pb-2`}>
        <DialogTitle className="font-serif text-2xl leading-snug">Scan your ring</DialogTitle>
        <DialogDescription className="sr-only">Camera images stay on this device.</DialogDescription>
        <DialogClose asChild><Button size="customer-icon" variant="customer-icon" aria-label="Close scanner"
          className="text-ring-background hover:bg-white/10 focus-visible:outline-ring-accent-soft"><X aria-hidden /></Button></DialogClose>
      </header>
      {open && <CameraScan scan={scan} release={release} expired={expired} endpoint={endpoint}
        onReopen={reopen} onAccessChanged={revalidateMemory} />}
    </DialogContent>
  </Dialog>;
}
