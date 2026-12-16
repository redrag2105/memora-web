"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { X } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "@/lib/gsap-setup";
import { reducedMotionQuery } from "@/lib/motion";
import { acquireDialogScrollLock } from "@/lib/ui/use-dialog-scroll-lock";
import type { MemoryArchiveEntry } from "./memory-archive-data";
import styles from "./memory-archive.module.css";

const MemoryPosterFallback = dynamic(() => import("./digital-memory/memory-poster-fallback").then((module) => module.MemoryPosterFallback));

function transformBetween(photo: HTMLElement, origin: HTMLElement) {
  const from = origin.getBoundingClientRect();
  const to = photo.getBoundingClientRect();
  if (!from.width || !to.width) return;
  return {
    x: from.left + from.width / 2 - to.left - to.width / 2,
    y: from.top + from.height / 2 - to.top - to.height / 2,
    scale: from.width / to.width,
  };
}

export function MemoryArchivePreview({ entry, origin, onClose }: {
  entry: MemoryArchiveEntry; origin: HTMLElement | null; onClose: () => void;
}) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const motion = useRef<gsap.core.Tween | undefined>(undefined);
  const closing = useRef(false);
  const [image, setImage] = useState<string | undefined>(entry.image);

  useLayoutEffect(() => {
    const surface = dialog.current;
    const photo = paper.current;
    if (!surface || !photo) return;
    surface.showModal();
    const releaseScroll = acquireDialogScrollLock();
    const start = origin && transformBetween(photo, origin);
    if (start && !matchMedia(reducedMotionQuery).matches) {
      motion.current = gsap.fromTo(photo, start, { x: 0, y: 0, scale: 1, duration: .62, ease: "power3.inOut" });
    }
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      motion.current?.kill();
      if (surface.open) surface.close();
      releaseScroll();
    };
  }, [origin]);

  function dismiss() {
    if (closing.current) return;
    closing.current = true;
    const surface = dialog.current;
    const photo = paper.current;
    motion.current?.kill();
    const finish = () => { surface?.close(); onClose(); };
    if (!photo || !origin?.isConnected || matchMedia(reducedMotionQuery).matches) { finish(); return; }
    surface?.setAttribute("data-closing", "");
    // Measure the settled picture even if Close interrupts its opening flight.
    const x = gsap.getProperty(photo, "x"), y = gsap.getProperty(photo, "y"), scale = gsap.getProperty(photo, "scale");
    gsap.set(photo, { x: 0, y: 0, scale: 1 });
    const destination = transformBetween(photo, origin);
    gsap.set(photo, { x, y, scale });
    motion.current = gsap.to(photo, {
      ...destination, opacity: destination ? 1 : 0, duration: .44, ease: "power3.inOut", onComplete: finish,
    });
  }

  return (
    <dialog ref={dialog} className={styles.preview} aria-labelledby={title} data-lenis-prevent
      onCancel={(event) => { event.preventDefault(); dismiss(); }}
      onClick={(event) => { if (event.target === event.currentTarget) dismiss(); }}>
      <button type="button" className={styles.previewClose} ref={closeButton} onClick={dismiss}>
        <X size={18} aria-hidden /> Close
      </button>
      <figure className={styles.previewFigure}>
        <div ref={paper} className={styles.previewPaper}>
          {image ? <Image src={image} alt={`Sample Digital Memory poster: ${entry.name}`} width={480} height={640}
            unoptimized draggable={false} onError={() => setImage(image === entry.kitThumbnail ? undefined : entry.kitThumbnail)} />
            : <MemoryPosterFallback entry={entry} />}
        </div>
        <figcaption id={title} lang={entry.lang}>{entry.name}</figcaption>
      </figure>
    </dialog>
  );
}
