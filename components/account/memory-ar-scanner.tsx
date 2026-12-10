"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ScanLine } from "lucide-react";
import { accountPrimaryButton, accountTextButton } from "@/components/account/account-form";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { memoryArReadiness, type MemoryArScan } from "@/lib/memory-recipient";
import type { z } from "zod";

type Point = { x: number; y: number };
type WorkerResponse = { kind: "ready" | "unavailable" } | { kind: "frame"; corners?: Point[] };
type Status = "preparing" | "permission" | "scanning" | "matched" | "complete" | "unavailable" | "camera" | "unsupported" | "expired" | "access" | "unrecognized";
const messages: Record<Status, string> = {
  preparing: "Preparing the reference image…",
  permission: "Allow camera access in your browser to scan the ring.",
  scanning: "Hold the engraving close and steady. Tilt the ring slightly to reduce glare.",
  matched: "Engraving recognized.",
  complete: "Engraving recognized.",
  unavailable: "AR is not ready for this memory. You can still open the shared content.",
  camera: "Camera access is unavailable. Check your browser permissions or return to the memory.",
  unsupported: "This browser cannot open the AR scanner. You can still view the memory.",
  expired: "The AR link expired. Reopen the memory for a fresh link.",
  access: "AR access changed. Reopen the shared memory to check access.",
  unrecognized: "The engraving could not be recognized. Try again in softer light or return to the memory.",
};

function CameraScan({ scan }: { scan: MemoryArScan }) {
  const video = useRef<HTMLVideoElement>(null);
  const [run, setRun] = useState(0);
  const [status, setStatus] = useState<Status>("preparing");
  const [corners, setCorners] = useState<Point[]>();
  const [aspect, setAspect] = useState(4 / 3);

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
    let matched = false;
    let last: Point[] | undefined;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    function stop() {
      controller.abort();
      window.clearTimeout(nextFrame);
      window.clearTimeout(expiry);
      window.clearTimeout(timeout);
      worker?.terminate();
      stream?.getTracks().forEach((track) => track.stop());
      if (camera) camera.srcObject = null;
    }
    function fail(reason: Status) {
      if (signal.aborted) return;
      stop();
      setCorners(undefined);
      setStatus(reason);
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
        setAspect(width / height);
      }
      context.drawImage(camera, 0, 0, width, height);
      const frame = context.getImageData(0, 0, width, height);
      worker?.postMessage({ kind: "frame", frame }, [frame.data.buffer]);
    }
    async function openCamera() {
      if (signal.aborted || !camera) return;
      setStatus("permission");
      try {
        const available = await navigator.mediaDevices.getUserMedia({ audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 960 }, height: { ideal: 720 } } });
        if (signal.aborted) { available.getTracks().forEach((track) => track.stop()); return; }
        stream = available;
        stream.getVideoTracks().forEach((track) => track.addEventListener("ended", () => fail("camera"), { once: true }));
        camera.srcObject = stream;
        await camera.play();
        if (signal.aborted) return;
        setStatus("scanning");
        window.clearTimeout(timeout);
        timeout = window.setTimeout(() => fail("unrecognized"), 35_000);
        capture();
      } catch { fail("camera"); }
    }
    async function prepare() {
      if (!navigator.mediaDevices?.getUserMedia || !context || typeof Worker === "undefined" || typeof createImageBitmap !== "function") {
        fail("unsupported");
        return;
      }
      expiry = window.setTimeout(() => fail("expired"), Math.max(0, scan.expiresAt - Date.now()));
      timeout = window.setTimeout(() => fail("unavailable"), 25_000);
      try {
        const response = await fetch("/api/memory/invitation?view=ar-target", {
          cache: "no-store", credentials: "same-origin", redirect: "error", signal,
          headers: { "X-Memory-AR-View": scan.view },
        });
        if (!response.ok || response.headers.get("Content-Type") !== "image/png") {
          fail(response.status === 401 || response.status === 403 ? "access" : "unavailable");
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
          if (hits >= 2 && !matched) {
            matched = true;
            window.clearTimeout(timeout);
            timeout = window.setTimeout(() => fail("complete"), 20_000);
            setStatus("matched");
          }
          if (matched) setCorners(hits >= 2 ? next : undefined);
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
      stop();
    };
  }, [run, scan]);

  const loading = status === "preparing" || status === "permission";
  const live = status === "scanning" || status === "matched";
  return <>
    <div className="relative mx-auto max-w-full overflow-hidden rounded-lg bg-customer-ink/95"
      style={{ aspectRatio: aspect, width: `min(100%, calc(48dvh * ${aspect}))` }}>
      <video ref={video} autoPlay muted playsInline aria-label="Ring camera preview"
        className={`absolute inset-0 size-full object-contain ${live ? "visible" : "invisible"}`} />
      {loading && <Skeleton className="absolute inset-0 size-full rounded-lg" />}
      {live && corners && <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 size-full">
        <polygon points={corners.map(({ x, y }) => `${x * 1000},${y * 1000}`).join(" ")}
          stroke="#f5d799" strokeWidth="2" fill="#f5d79922" vectorEffect="non-scaling-stroke" />
      </svg>}
      {!live && !loading && (status === "complete"
        ? <Check aria-hidden="true" className="absolute top-1/2 left-1/2 size-9 -translate-1/2 text-white/80" />
        : <ScanLine aria-hidden="true" className="absolute top-1/2 left-1/2 size-9 -translate-1/2 text-white/50" />)}
    </div>
    <p role="status" className="min-h-10 leading-relaxed">{messages[status]}</p>
    <div className="flex flex-wrap items-center gap-3">
      <DialogClose asChild><button type="button" className={accountPrimaryButton}>Back to memory</button></DialogClose>
      {(status === "camera" || status === "unrecognized") && Date.now() < scan.expiresAt &&
        <button type="button" className={accountTextButton} onClick={() => { setStatus("preparing"); setRun(run + 1); }}>Try again</button>}
    </div>
  </>;
}

export function MemoryArScanner({ scan }: { scan: MemoryArScan }) {
  const [open, setOpen] = useState(false);
  const [expired, setExpired] = useState(false);
  const [availability, setAvailability] = useState<"checking" | "access" | z.output<typeof memoryArReadiness>>("checking");
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => setExpired(true), Math.max(0, scan.expiresAt - Date.now()));
    fetch("/api/memory/invitation?view=ar-status", {
      cache: "no-store", credentials: "same-origin", redirect: "error", signal: controller.signal,
      headers: { "X-Memory-AR-View": scan.view },
    }).then(async (response) => {
      const status = response.ok ? memoryArReadiness.safeParse((await response.json()).status).data : undefined;
      if (!controller.signal.aborted) setAvailability(status ?? ([401, 403, 404].includes(response.status) ? "access" : "pending"));
    }).catch(() => { if (!controller.signal.aborted) setAvailability("pending"); });
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [scan]);
  if (availability === "checking" && !expired) return <Skeleton className="mb-4 h-11 w-36" />;
  if (!open && (expired || availability !== "ready")) {
    const text = {
      missing: "An AR target is not available for this memory yet.",
      pending: "AR is still getting ready. You can view the memory below.",
      quality: "This engraving cannot be scanned reliably. You can view the memory below.",
      invalid: "The AR target could not be verified. You can view the memory below.",
      expired: messages.expired,
      access: messages.access,
      checking: messages.preparing,
      ready: messages.unavailable,
    };
    return <p className="mb-3 text-sm" role="status">{text[expired ? "expired" : availability]}</p>;
  }
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <button type="button" className={`${accountPrimaryButton} mb-4 inline-flex items-center gap-2`}>
        <ScanLine aria-hidden="true" className="size-4" /> Open WebAR
      </button>
    </DialogTrigger>
    {open && <DialogContent appearance="customer" className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
      <DialogTitle className="pr-10 font-serif text-2xl">Scan your ring</DialogTitle>
      <DialogDescription>Camera images stay on this device.</DialogDescription>
      <CameraScan scan={scan} />
    </DialogContent>}
  </Dialog>;
}
