"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, Maximize2, RotateCcw } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { brandSignatureCopy } from "@/lib/ui/brand-signature-copy";
import { MemoryArchivePreview } from "../memory-archive-preview";
import type { MemoryArchiveEntry } from "../memory-archive-data";
import { useMemoryOpening } from "./digital-memory-motion";
import { EnvelopeScene } from "./envelope-scene";
import { envelopeFor, prepareEnvelope } from "./envelope-registry";
import styles from "./digital-memory.module.css";

const wrap = (index: number, length: number) => ((index % length) + length) % length;
const countLabel = (index: number) => String(index).padStart(2, "0");
const nearby = [-3, -2, -1, 0, 1, 2, 3];

type Gesture = { id: number; x: number; y: number; horizontal: boolean };

/** Digital Memory · The Sealed Memory. A sealed keepsake opens into the Memory Kit samples. */
export function DigitalMemory({ entries }: { entries: MemoryArchiveEntry[] }) {
  const section = useRef<HTMLElement>(null);
  const activePrint = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture | undefined>(undefined);
  const ignoreClick = useRef(false);
  const replayPending = useRef(false);
  const [position, setPosition] = useState<{ active: number; previous?: number }>({ active: 0 });
  const [preview, setPreview] = useState<{ origin: HTMLElement | null }>();
  const initialEnvelope = envelopeFor(entries[0]?.id ?? "");
  const [envelope, setEnvelope] = useState(initialEnvelope);
  const [unavailable, setUnavailable] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [replayError, setReplayError] = useState("");
  const { active, previous } = position;
  const opening = useMemoryOpening(section, !unavailable);

  useEffect(() => {
    const root = section.current;
    if (!root) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      // Warm the four neighbouring prints on approach, before their first visible frame.
      for (const image of root.querySelectorAll<HTMLImageElement>('[data-distance="1"] img, [data-distance="2"] img')) {
        image.loading = "eager";
        void image.decode().catch(() => undefined);
      }
    }, { rootMargin: "0px 0px 520px" });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!replayPending.current) return;
    replayPending.current = false;
    opening.current?.replay();
  }, [envelope, opening]);

  useEffect(() => {
    if (previous === undefined) return;
    const release = window.setTimeout(() => {
      setPosition((current) => current.active === active && current.previous === previous ? { active } : current);
    }, 700);
    return () => window.clearTimeout(release);
  }, [active, previous]);

  if (!entries.length) return null;
  const entry = entries[active];
  const indices = new Set(nearby.map((offset) => wrap(active + offset, entries.length)));
  // Keep departing prints mounted until they have cleared the two visible wings.
  if (previous !== undefined) {
    for (const offset of nearby.slice(1, -1)) indices.add(wrap(previous + offset, entries.length));
  }

  function turnTo(index: number) {
    setReplayError("");
    setPosition((current) => index === current.active ? current : { active: index, previous: current.active });
  }

  function showPreview(source: HTMLElement) {
    trigger.current = source;
    setPreview({ origin: activePrint.current });
  }

  function closePreview() {
    setPreview(undefined);
    trigger.current?.focus({ preventScroll: true });
  }

  async function replay() {
    if (preparing || unavailable) return;
    const next = envelopeFor(entry.id);
    if (next.id === envelope.id) {
      opening.current?.replay();
      return;
    }
    setPreparing(true);
    setReplayError("");
    try {
      await prepareEnvelope(next);
      if (!section.current?.hasAttribute("data-memory-settled") ||
        activePrint.current?.dataset.printId !== entry.id || section.current.querySelector("dialog[open]")) return;
      replayPending.current = true;
      setEnvelope(next);
    } catch {
      if (section.current) setReplayError("Envelope unavailable. The memory is ready to view.");
    } finally {
      if (section.current) setPreparing(false);
    }
  }

  function browseWithKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      turnTo(wrap(active + (event.key === "ArrowLeft" ? -1 : 1), entries.length));
    } else if ((event.key === "Enter" || event.key === " ") && event.target === event.currentTarget) {
      event.preventDefault();
      showPreview(event.currentTarget);
    }
  }

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    ignoreClick.current = false;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false };
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.horizontal) {
      // A vertical intent belongs to the page.
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { gesture.current = undefined; return; }
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
      current.horizontal = true;
      ignoreClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.setAttribute("data-dragging", "");
    }
    event.currentTarget.style.setProperty("--drag", `${Math.max(-110, Math.min(110, dx * .65))}px`);
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current;
    if (event.type === "lostpointercapture" && event.target !== event.currentTarget) return;
    if (!current || current.id !== event.pointerId) return;
    gesture.current = undefined;
    event.currentTarget.removeAttribute("data-dragging");
    event.currentTarget.style.removeProperty("--drag");
    const dx = event.clientX - current.x;
    if (current.horizontal && event.type === "pointerup" && Math.abs(dx) >= 38) {
      turnTo(wrap(active + (dx < 0 ? 1 : -1), entries.length));
    }
  }

  return (
    <section id="memory" className={styles.memory} ref={section} aria-labelledby="memory-title">
      <span id="journey" className={styles.legacyAnchor} aria-hidden="true" />
      <div className={styles.stage} data-memory-stage>
        <header className={styles.heading} data-memory-heading>
          <p className={styles.eyebrow}>Digital Memory</p>
          <h2 id="memory-title" tabIndex={-1}>A little piece <em className="font-signature">{brandSignatureCopy.en.memory}</em></h2>
        </header>
        <p className={styles.intro}>Link photos and a message to an eligible ring, and choose who can view them.</p>

        <div className={styles.theatre}>
          <EnvelopeScene envelope={envelope} initial={envelope.id === initialEnvelope.id} onUnavailable={() => setUnavailable(true)}>
            <div className={styles.gallery} role="group" aria-label="Memory gallery. Use the arrow keys to browse."
              tabIndex={0} data-memory-interactive data-memory-gallery onKeyDown={browseWithKeys}
              onPointerDown={beginDrag} onPointerMove={moveDrag} onPointerUp={endDrag}
              onPointerCancel={endDrag} onLostPointerCapture={endDrag}
              onClickCapture={(event) => {
                if (!ignoreClick.current || event.detail === 0) return;
                ignoreClick.current = false;
                event.preventDefault();
                event.stopPropagation();
              }}>
              {Array.from(indices, (index) => {
                const print = entries[index];
                const offset = wrap(index - active + Math.floor(entries.length / 2), entries.length) - Math.floor(entries.length / 2);
                const distance = Math.abs(offset);
                const placement = Math.max(-3, Math.min(3, offset));
                const featured = offset === 0;
                return (
                  <button type="button" key={print.id} className={styles.print} data-distance={Math.min(distance, 3)}
                    ref={featured ? activePrint : undefined} data-print-id={print.id}
                    data-preview-origin={featured && preview !== undefined ? "" : undefined} tabIndex={-1}
                    disabled={distance > 2} aria-hidden={distance > 2 || undefined}
                    aria-label={featured ? `Open ${print.name}` : `Show ${print.name}`}
                    style={{ "--slot": placement } as CSSProperties}
                    onClick={(event) => featured ? showPreview(event.currentTarget) : turnTo(index)}>
                    <span className={styles.artworkFallback} aria-hidden="true">{print.name}</span>
                    <Image src={print.image} width={480} height={640} unoptimized draggable={false} alt=""
                      loading={featured ? "eager" : "lazy"} fetchPriority="low" onError={({ currentTarget: image }) => {
                        if (image.getAttribute("src") !== print.kitThumbnail) image.src = print.kitThumbnail;
                        else image.parentElement?.setAttribute("data-artwork-missing", "");
                      }} />
                  </button>
                );
              })}
            </div>
          </EnvelopeScene>
          <button type="button" className={styles.opener} data-memory-opener
            onClick={() => opening.current?.open()}>
            Open the envelope
          </button>
        </div>

        <div className={styles.controls} data-memory-controls data-memory-interactive>
          <div className={styles.caption}>
            <p className={styles.templateName} lang={entry.lang} aria-live="polite">{entry.name}</p>
            <p className={styles.previewLabel} role="status">{replayError || "Sample memory"}</p>
          </div>
          <div className={styles.navigation} role="group" aria-label="Browse memory templates">
            <button type="button" aria-label="Previous memory" onClick={() => turnTo(wrap(active - 1, entries.length))}>
              <ArrowLeft size={17} aria-hidden />
            </button>
            <span aria-label={`Memory ${active + 1} of ${entries.length}`}>{countLabel(active + 1)} / {countLabel(entries.length)}</span>
            <button type="button" aria-label="Next memory" onClick={() => turnTo(wrap(active + 1, entries.length))}>
              <ArrowRight size={17} aria-hidden />
            </button>
          </div>
          <div className={styles.actions}>
            {!unavailable && <button type="button" className={styles.replayAction} onClick={replay}
              aria-busy={preparing} aria-disabled={preparing} aria-label={`Replay opening with ${envelopeFor(entry.id).name}`}
              title="Replay opening">
              <RotateCcw size={16} strokeWidth={1.65} aria-hidden />
              <span>Replay opening</span>
            </button>}
            <button type="button" className={styles.openAction} onClick={(event) => showPreview(event.currentTarget)}>
              Preview sample <Maximize2 size={14} strokeWidth={1.7} aria-hidden />
            </button>
          </div>
        </div>
      </div>
      {preview && <MemoryArchivePreview entry={entry} origin={preview.origin} onClose={closePreview} />}
    </section>
  );
}
