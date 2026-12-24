"use client";

import { Minus, Pencil, Plus, CircleAlert } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { memoraSizeMeasurements } from "@/lib/catalog/memora-size-measurements";
import { isStudioSize, studioSizeInputPattern, studioSizeNumber, studioSizeShortcuts } from "@/lib/catalog/studio-size";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { formatVND } from "@/lib/formatters";
import type { PresetVariant } from "@/lib/catalog/preset-configuration";
import styles from "./preset-product.module.css";

type SizeVariant = Pick<PresetVariant, "minSize" | "maxSize" | "standardSize">;

const cell = 54;
const settleMs = 130;

export function PresetSizeWheel({ id, value, variants, variant, issue, resizeFee, onChoose, onEdit = () => {}, onOutsideRange, studio, confirmSize }: {
  id: string; value: string; variants: SizeVariant[]; variant: SizeVariant; issue?: string;
  resizeFee?: number; onChoose: (value: string) => void; onEdit?: (editing: boolean) => void; onOutsideRange?: (size: string) => void;
  studio?: { active: boolean; confirmSize: boolean };
  confirmSize?: boolean;
}) {
  const parsed = studioSizeNumber(value);
  const valid = isStudioSize(value, variant);
  const options = [...new Set([...variants.flatMap(studioSizeShortcuts), ...(valid ? [parsed] : [])])].sort((a, b) => a - b);
  const optionsKey = options.join(",");
  const selected = options.indexOf(parsed);
  const anchor = selected >= 0 ? selected : Math.max(0, options.indexOf(variant.standardSize));
  const previous = selected > 0 ? selected - 1 : -1;
  const next = selected < 0 ? anchor : selected + 1;
  const metrics = valid ? memoraSizeMeasurements[parsed] : undefined;
  const inputId = useId();
  const rail = useRef<HTMLDivElement>(null);
  const editControl = useRef<HTMLButtonElement>(null);
  const programTarget = useRef<number | undefined>(undefined);
  const userScroll = useRef(false);
  const touchStart = useRef<{ x: number; y: number } | undefined>(undefined);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const drag = useRef<{ id: number; x: number; left: number; moved: boolean } | undefined>(undefined);
  const ignoreClick = useRef(false);
  const [candidate, setCandidate] = useState<number>();
  const [draft, setDraft] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const editing = draft !== undefined;
  const active = studio?.active ?? true;
  const needsConfirmation = confirmSize ?? studio?.confirmSize;
  const message = invalid ? "Enter a size available in this metal." : issue;
  const issueId = `${id}-issue`;
  const describedBy = `${id}-range${message ? ` ${issueId}` : ""}`;

  useLayoutEffect(() => {
    if (!active) {
      clearTimeout(settleTimer.current);
      programTarget.current = undefined;
      userScroll.current = false;
      setCandidate(undefined);
      return;
    }
    const row = rail.current;
    if (!row || programTarget.current === anchor) return;
    programTarget.current = anchor;
    row.scrollTo({ left: anchor * cell, behavior: "instant" });
  }, [active, anchor, editing]);
  useLayoutEffect(() => () => clearTimeout(settleTimer.current), [optionsKey, variant]);

  function commit(index: number) {
    const option = options[index];
    if (option === undefined) return;
    clearTimeout(settleTimer.current);
    userScroll.current = false;
    programTarget.current = index;
    setCandidate(undefined);
    rail.current?.scrollTo({ left: index * cell, behavior: prefersReducedMotion() ? "instant" : "smooth" });
    if (option !== parsed || needsConfirmation) onChoose(String(option));
  }

  function scrollChanged(row: HTMLDivElement) {
    const index = Math.min(options.length - 1, Math.max(0, Math.round(row.scrollLeft / cell)));
    if (programTarget.current !== undefined) {
      if (Math.abs(row.scrollLeft - programTarget.current * cell) < 1) programTarget.current = undefined;
      return;
    }
    if (!userScroll.current) return;
    setCandidate(index);
    clearTimeout(settleTimer.current);
    if (!drag.current?.moved) settleTimer.current = setTimeout(() => commit(index), settleMs);
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    ignoreClick.current = false;
    if (event.pointerType === "mouse" && event.button === 0) {
      drag.current = { id: event.pointerId, x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
    }
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId || !event.buttons) return;
    const dx = event.clientX - gesture.x;
    if (!gesture.moved && Math.abs(dx) < 5) return;
    const row = event.currentTarget;
    gesture.moved = true;
    programTarget.current = undefined;
    userScroll.current = true;
    row.setPointerCapture(event.pointerId);
    row.dataset.dragging = "true";
    row.scrollLeft = gesture.left - dx;
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId) return;
    drag.current = undefined;
    if (!gesture.moved) return;
    ignoreClick.current = true;
    const row = event.currentTarget;
    delete row.dataset.dragging;
    commit(Math.min(options.length - 1, Math.max(0, Math.round(row.scrollLeft / cell))));
  }

  function finishEditing(save: boolean, restoreFocus = false) {
    if (save && draft !== undefined && !variants.some((option) => isStudioSize(draft, option))) {
      setInvalid(true);
      return;
    }
    if (save && draft !== undefined) onChoose(String(studioSizeNumber(draft)));
    programTarget.current = undefined;
    setCandidate(undefined);
    setDraft(undefined);
    setInvalid(false);
    onEdit(false);
    if (restoreFocus) requestAnimationFrame(() => editControl.current?.focus({ preventScroll: true }));
  }

  return <div id={id} tabIndex={-1} role="group" aria-labelledby={`${id}-label`} className={styles.field}
    aria-describedby={describedBy}>
    <div className={styles.fieldHeading}>
      <h2 id={`${id}-label`}>Ring size <output className={styles.sizeValue}>
        {candidate === undefined ? (valid ? parsed : "—") : options[candidate]}
      </output></h2>
      <Link href="/sizing?scale=memora#how-to-measure" className={styles.sizeGuide} target="_blank" rel="noopener noreferrer">
        Size guide
      </Link>
    </div>
    <div className={styles.wheel} data-invalid={Boolean(message) || undefined}>
      <button type="button" className={styles.wheelStep} disabled={editing || previous < 0}
        aria-label="Decrease size" onClick={() => commit(previous)}><Minus size={17} aria-hidden /></button>
      <div className={styles.wheelCenter}>
        {editing ? <>
          <label htmlFor={inputId} className="sr-only">Memora ring size</label>
          <input id={inputId} type="text" inputMode="decimal" maxLength={12} autoComplete="off" autoFocus
            aria-invalid={Boolean(message) || undefined} aria-describedby={describedBy} className={styles.wheelInput} value={draft}
            data-pdp-validation-control=""
            onChange={(event) => { if (studioSizeInputPattern.test(event.target.value)) { setDraft(event.target.value); setInvalid(false); } }}
            onBlur={() => finishEditing(true)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === "Escape") {
                event.preventDefault();
                finishEditing(event.key === "Enter", true);
              }
            }} />
        </> : <div ref={rail} className={styles.wheelTrack} role="group" aria-label="Available sizes" data-lenis-prevent-horizontal
          onScroll={(event) => scrollChanged(event.currentTarget)}
          onWheel={(event) => {
            if (!event.deltaX && !event.shiftKey) return;
            programTarget.current = undefined;
            userScroll.current = true;
          }}
          onTouchStart={(event) => {
            const touch = event.touches[0];
            touchStart.current = event.touches.length === 1 && touch ? { x: touch.clientX, y: touch.clientY } : undefined;
          }}
          onTouchMove={(event) => {
            const start = touchStart.current;
            const touch = event.touches[0];
            if (!start || !touch || event.touches.length !== 1) return;
            const x = Math.abs(touch.clientX - start.x);
            if (x < 5 || x <= Math.abs(touch.clientY - start.y)) return;
            programTarget.current = undefined;
            userScroll.current = true;
          }}
          onTouchEnd={() => { touchStart.current = undefined; }}
          onTouchCancel={() => { touchStart.current = undefined; }}
          onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}
          onKeyDown={(event) => {
            const buttons = event.currentTarget.querySelectorAll("button");
            const focused = Array.from(buttons).findIndex((button) => button === event.target);
            const cursor = focused < 0 ? anchor : focused;
            const index = ({ ArrowLeft: cursor - 1, ArrowRight: cursor + 1, Home: 0, End: options.length - 1 } as Record<string, number>)[event.key];
            if (index === undefined) return;
            event.preventDefault();
            if (options[index] === undefined) return;
            commit(index);
            buttons[index]?.focus({ preventScroll: true });
          }}>
          {options.map((option, index) => <button type="button" key={option}
            aria-label={`Size ${option}`} aria-pressed={selected === index} tabIndex={index === anchor ? 0 : -1}
            data-pdp-validation-control={index === anchor ? "" : undefined}
            aria-describedby={message ? describedBy : undefined}
            data-current={(candidate ?? selected) === index || undefined}
            data-major={Number.isInteger(option) || undefined}
            onClick={() => {
              if (ignoreClick.current) { ignoreClick.current = false; return; }
              commit(index);
            }}><span aria-hidden />{option}</button>)}
        </div>}
      </div>
      <button type="button" className={styles.wheelStep} disabled={editing || next >= options.length}
        aria-label="Increase size" onClick={() => commit(next)}><Plus size={17} aria-hidden /></button>
    </div>
    {invalid && draft !== undefined && onOutsideRange && studioSizeNumber(draft) > 0 && <button type="button"
      className="min-h-11 text-xs font-semibold underline underline-offset-4" onPointerDown={(event) => event.preventDefault()} onClick={() => {
        onOutsideRange(String(studioSizeNumber(draft)));
        finishEditing(false);
      }}>{studio ? `Use size ${draft} in a custom design` : "Discuss custom sizing in Studio"}</button>}
    {(message || valid) && <div className={styles.measurements}>
      {message ? <p className={styles.fieldError} role="status" id={issueId}><CircleAlert size={14} aria-hidden />{message}</p>
        : metrics ? <dl className={styles.wheelMetrics}>
        <div><dt>Circumference</dt><dd>{metrics[0]} mm</dd></div>
        <div><dt>Inner diameter</dt><dd>{metrics[1]} mm</dd></div>
      </dl> : valid && <p className={styles.muted}>Measurements are unavailable for this size.</p>}
    </div>}
    <div className={styles.wheelFoot}>
      <p className={styles.muted} id={`${id}-range`}>
        {variant.minSize === variant.maxSize ? `Standard size ${variant.standardSize}` : `Sizes ${variant.minSize}–${variant.maxSize} for this blank`}
        {valid && resizeFee !== undefined && <span>{resizeFee ? ` · Resize +${formatVND(resizeFee)}` : ""}</span>}
      </p>
      {(onOutsideRange || variants.some(({ minSize, maxSize }) => minSize !== maxSize)) && (editing
        ? <button type="button" className={styles.sizeGuide} onPointerDown={(event) => event.preventDefault()}
          onClick={() => finishEditing(false, true)}>Cancel</button>
        : <button type="button" ref={editControl} className={styles.sizeGuide}
          onClick={() => { setDraft(value); setInvalid(false); onEdit(true); }}><Pencil size={13} aria-hidden /> Enter size</button>)}
    </div>
  </div>;
}
