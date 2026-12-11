import Image from "next/image";
import type { CSSProperties, ReactNode, Ref } from "react";
import { Camera, Check, Focus, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./memory-lens.module.css";

export type LensPoint = { x: number; y: number };
export type LensStatus = "preparing" | "permission" | "scanning" | "matched" | "complete" | "unavailable" |
  "camera" | "denied" | "unsupported" | "expired" | "access" | "unrecognized";

const copy: Record<LensStatus, { title: string; detail?: string }> = {
  preparing: { title: "Preparing scanner…" },
  permission: { title: "Allow camera access to continue." },
  scanning: { title: "Hold the engraving close and steady." },
  matched: { title: "Engraving recognized" },
  complete: { title: "Engraving recognized" },
  unavailable: { title: "Scanner unavailable" },
  camera: { title: "Camera unavailable", detail: "Check that a camera is connected and available." },
  denied: { title: "Camera access denied", detail: "Allow camera access in your browser settings." },
  unsupported: { title: "Camera scanning is unavailable in this browser" },
  expired: { title: "Scanner link expired", detail: "Reopen the memory for a fresh link." },
  access: { title: "Scanner access changed", detail: "Reopen the shared memory to check access." },
  unrecognized: { title: "Engraving not recognized", detail: "Try again in softer light." },
};

export function MemoryLensEntry({ checking, message, onRetry }: { checking?: boolean; message?: string; onRetry?: () => void }) {
  return <div className="relative isolate mb-4 grid min-h-36 w-full content-center overflow-hidden rounded-xl bg-ring-secondary px-4 py-4 text-ring-background sm:px-6">
    <Image src="/image/memory-portal-ring.png" width={176} height={152} alt="" aria-hidden
      className="pointer-events-none absolute -right-8 bottom-0 -z-10 h-full w-40 object-cover object-center opacity-45 sm:right-2 sm:w-52 sm:opacity-65" />
    <h2 className="mb-2 max-w-[10.5rem] font-serif text-xl leading-tight sm:max-w-none sm:text-2xl">
      See the memory in your ring.
    </h2>
    {checking ? <span role="status"><span className="sr-only">Checking scanner availability…</span>
      <Skeleton tone="inverse" className="mt-1 h-11 w-32" /></span> :
      message ? <div className="max-w-[70%] text-sm">
        <p role="status">{message}</p>
        {onRetry && <Button type="button" variant="customer-inverse" size="customer-sm" className="mt-2" onClick={onRetry}>
          Check WebAR again
        </Button>}
      </div> :
      <DialogTrigger asChild><Button variant="customer-inverse" size="customer" className="w-fit">
        <ScanLine aria-hidden /> Open WebAR
      </Button></DialogTrigger>}
  </div>;
}

export function MemoryLensViewport({ video, aspect, status, corners }: {
  video: Ref<HTMLVideoElement>; aspect: number; status: LensStatus; corners?: LensPoint[];
}) {
  const live = status === "scanning" || status === "matched";
  const successful = status === "matched" || status === "complete";
  return <div data-lens-wide={aspect >= 1.25 ? "" : undefined}
    className={`${styles.viewport} mx-2 grid place-items-center overflow-hidden rounded-lg bg-black/40 sm:mx-5`}>
    <div data-lens-video-bounds className={`${styles.videoBounds} relative isolate overflow-hidden`}
      style={{ "--lens-aspect": aspect } as CSSProperties}>
      <video ref={video} autoPlay muted playsInline aria-label="Ring camera preview"
        className={`absolute inset-0 size-full object-contain ${live ? "visible" : "invisible"}`} />
      {status === "preparing" && <Skeleton tone="inverse" className="absolute inset-0 size-full rounded-none opacity-40" />}
      {live && <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
        <div className={`relative grid aspect-[1.5] w-[56%] max-w-72 place-items-center overflow-hidden transition-colors duration-350 motion-reduce:transition-none ${successful ? "text-ring-accent" : "text-ring-background/85"}`}>
          <i className="absolute top-0 left-0 size-5 rounded-tl-md border-t border-l border-current" />
          <i className="absolute top-0 right-0 size-5 rounded-tr-md border-t border-r border-current" />
          <i className="absolute bottom-0 left-0 size-5 rounded-bl-md border-b border-l border-current" />
          <i className="absolute right-0 bottom-0 size-5 rounded-br-md border-r border-b border-current" />
          {!successful && <span className={styles.sweep} />}
        </div>
      </div>}
      {live && corners && <svg aria-hidden viewBox="0 0 1000 1000" preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 size-full text-ring-accent-soft">
        <polygon className={styles.outline} fill="none" stroke="currentColor" strokeWidth="1.7" vectorEffect="non-scaling-stroke"
          points={corners.map(({ x, y }) => `${x * 1000},${y * 1000}`).join(" ")} />
      </svg>}
      {!live && status !== "preparing" && <div aria-hidden className="absolute inset-0 grid place-items-center text-ring-accent-soft/75">
        {successful ? <Check className={`${styles.check} size-16 rounded-full border border-ring-accent/45 p-4`} strokeWidth={1.2} /> :
          status === "permission" || status === "camera" || status === "denied" ? <Camera className="size-11" strokeWidth={1.25} /> :
            <Focus className="size-10" strokeWidth={1.2} />}
      </div>}
    </div>
  </div>;
}

export function MemoryLensStatus({ status, retry, reopen, detail }: {
  status: LensStatus; retry?: () => void; reopen: () => void; detail?: string;
}) {
  const successful = status === "matched" || status === "complete";
  const fallback = !successful && !["preparing", "permission", "scanning"].includes(status);
  const { title } = copy[status];
  const description = detail ?? copy[status].detail;
  const canReopen = status === "expired" || status === "access";
  let action: ReactNode;
  if (fallback) action = <>
    {canReopen ? <Button variant="customer-inverse" size="customer" onClick={reopen}>Reopen memory</Button> :
      retry && <Button variant="customer-inverse" size="customer" onClick={retry}>Try again</Button>}
    <DialogClose asChild><Button variant="customer-inverse-secondary" size="customer">Back to memory</Button></DialogClose>
  </>;
  if (successful && retry) action = <Button variant="customer-inverse" size="customer" onClick={retry}>Scan again</Button>;
  return <footer data-lens-success={successful ? "" : undefined}
    className={`${styles.footer} grid min-w-0 gap-2 pt-2 sm:grid-cols-[1fr_auto] sm:items-center sm:px-5 sm:pt-3`}>
    <div role="status" aria-atomic="true" className="min-w-0">
      <div className="flex items-center gap-2">
        {successful && <Check aria-hidden className={`${styles.check} size-4 shrink-0 text-ring-accent-soft`} />}
        <p className="text-sm font-semibold leading-snug">{title}</p>
      </div>
      {description && <p className="mt-1 text-xs leading-normal text-ring-background/75">{description}</p>}
    </div>
    {action && <div className="flex flex-wrap gap-2">{action}</div>}
  </footer>;
}
