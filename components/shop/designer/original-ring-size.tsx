"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import { memoraSizeMeasurements, memoraSizeOptions } from "@/lib/catalog/memora-size-measurements";
import { studioSizeNumber } from "@/lib/catalog/studio-size";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import type { ConfigurationCommit, PendingSurfaceEdit } from "./private-shape-workbench";
import styles from "./ivory-creation.module.css";

const referenceIndex = memoraSizeOptions.indexOf("13");

export function OriginalRingSize({ id, value, preference, onChoose, onContinue, onPendingEdit, sizes = memoraSizeOptions,
  validateSize, required = false, issue }: {
  id: string;
  value: string;
  preference?: string;
  onChoose: (size: string) => ConfigurationCommit;
  onContinue: () => void;
  onPendingEdit: (edit?: PendingSurfaceEdit) => void;
  sizes?: readonly string[];
  validateSize?: (value: string) => boolean;
  required?: boolean;
  issue?: string;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [draft, setDraft] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const [rejected, setRejected] = useState(false);
  const selected = sizes.indexOf(value);
  const centered = selected < 0 ? Math.min(sizes.length - 1, referenceIndex) : selected;
  const proposed = draft?.trim() ? String(studioSizeNumber(draft)) : "";
  const valid = !proposed ? !required : validateSize?.(proposed) ?? sizes.includes(proposed);
  const measurements = memoraSizeMeasurements[Number(value)];
  const preferredSize = String(studioSizeNumber(preference?.match(/\d+(?:[.,]\d+)?/)?.[0] ?? ""));

  useLayoutEffect(() => {
    const strip = rail.current;
    if (!strip) return;
    const centerOption = (smooth: boolean) => {
      const tick = strip.children[centered];
      if (!(tick instanceof HTMLElement)) return;
      strip.scrollTo({
        left: tick.offsetLeft - (strip.clientWidth - tick.offsetWidth) / 2,
        behavior: smooth && !prefersReducedMotion() ? "smooth" : "instant",
      });
    };
    centerOption(true);
    let width = strip.clientWidth;
    const resize = new ResizeObserver(() => {
      if (width === strip.clientWidth) return;
      width = strip.clientWidth;
      centerOption(false);
    });
    resize.observe(strip);
    return () => resize.disconnect();
  }, [centered, sizes]);

  function choose(size: string) {
    const result = size === value ? "unchanged" : onChoose(size);
    if (result === "rejected") {
      setRejected(true);
      return result;
    }
    setRejected(false);
    setDraft(undefined);
    setInvalid(false);
    onPendingEdit();
    return result;
  }

  function applyInput(showError = true) {
    if (draft === undefined) return true;
    if (!valid) {
      if (showError) setInvalid(true);
      return false;
    }
    return choose(proposed) !== "rejected";
  }

  useLayoutEffect(() => {
    if (draft === undefined || valid && proposed === value) onPendingEdit();
    else onPendingEdit({ kind: "size", apply: valid ? () => choose(proposed) : undefined, reason: "Enter a supported ring size before continuing.",
      discard: () => { setDraft(undefined); setInvalid(false); setRejected(false); } });
  });
  useLayoutEffect(() => () => onPendingEdit(), [onPendingEdit]);

  const typedIndex = draft === undefined ? -1 : sizes.indexOf(proposed);
  const stepIndex = typedIndex >= 0 ? typedIndex : selected;
  const previous = stepIndex < 0 ? centered : stepIndex - 1;
  const next = stepIndex < 0 ? centered : stepIndex + 1;
  return <form id={id} tabIndex={required ? -1 : undefined} className={styles.fitForm} onSubmit={(event) => {
    event.preventDefault();
    if (applyInput()) onContinue();
    else field.current?.focus();
  }}>
    <div className={styles.fitEntry}>
      <label htmlFor={`${id}-value`}>Ring size</label>
      <input ref={field} id={`${id}-value`} className={styles.sizeReadout} type="text" inputMode="decimal"
        autoComplete="off" maxLength={12} placeholder="—" value={draft ?? value}
        aria-invalid={invalid || undefined} aria-describedby={invalid || rejected ? errorId : undefined}
        onChange={(event) => { setDraft(event.target.value); setInvalid(false); setRejected(false); }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            applyInput();
          }
          if (event.key === "Escape") { setDraft(undefined); setInvalid(false); setRejected(false); }
        }} />
    </div>
    {(invalid || rejected) && <p id={errorId} className={styles.sizeIssue} role="alert">
      {rejected ? "This size could not be saved. Your saved size is unchanged." : "Enter a size shown on the MEMORA ruler."}
    </p>}
    {!invalid && !rejected && draft !== undefined && proposed !== value && <p className={styles.note}>
      Typed size is unsaved. Press Enter or Continue to confirm it.
    </p>}

    <div className={styles.fitWheel}>
      <button className={styles.fitStep} type="button" aria-label="Decrease size" disabled={previous < 0}
        onClick={() => choose(sizes[previous])}><Minus size={17} aria-hidden /></button>
      <div ref={rail} className={styles.sizeRuler} role="group" aria-label="Available MEMORA sizes" data-lenis-prevent-horizontal
        onKeyDown={(event) => {
          const options = Array.from(event.currentTarget.querySelectorAll("button"));
          const focused = options.indexOf(event.target as HTMLButtonElement);
          if (focused < 0) return;
          const positions: Record<string, number | undefined> = { ArrowLeft: focused - 1, ArrowRight: focused + 1, Home: 0, End: options.length - 1 };
          const index = positions[event.key];
          if (index === undefined) return;
          event.preventDefault();
          if (!options[index]) return;
          choose(sizes[index]);
          options[index].focus({ preventScroll: true });
        }}>
        {sizes.map((size, index) => <button key={size} type="button" aria-label={`Size ${size}`}
          aria-pressed={size === value} tabIndex={index === centered ? 0 : -1} onClick={() => choose(size)}>{size}</button>)}
      </div>
      <button className={styles.fitStep} type="button" aria-label="Increase size" disabled={next < 0 || next >= sizes.length}
        onClick={() => choose(sizes[next])}><Plus size={17} aria-hidden /></button>
    </div>

    {measurements && <dl className={styles.fitMeasurements} aria-live="polite">
      <div><dt>Inner circumference</dt><dd>{measurements[0]} mm</dd></div>
      <div><dt>Inner diameter</dt><dd>{measurements[1]} mm</dd></div>
    </dl>}
    <div className={styles.fitLinks}>
      <OperationalDialog atelierMotion size="selection" title="MEMORA size guide"
        description="Measure the inside diameter of a ring that fits. Use the closest size as a starting point for assessment."
        trigger={<button type="button" className={styles.quietLink}>Size guide</button>}>
          <div className={styles.sizeGuideTable} data-lenis-prevent tabIndex={0}>
            <table>
              <caption className="sr-only">MEMORA ring sizes and inside measurements</caption>
              <thead><tr><th scope="col">Size</th><th scope="col">Diameter</th><th scope="col">Circumference</th></tr></thead>
              <tbody>{memoraSizeOptions.map((size) => {
                const measure = memoraSizeMeasurements[Number(size)];
                return measure && <tr key={size} data-selected={size === value || undefined}>
                  <th scope="row">{size}{size === value && <span className="sr-only"> (selected)</span>}</th>
                  <td>{measure[1]} mm</td><td>{measure[0]} mm</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
      </OperationalDialog>
      {!required && <button type="button" className={styles.quietLink} aria-pressed={!value && !draft}
        onClick={() => choose("")}>I’m not sure yet</button>}
    </div>
    {preference && <details className={styles.placementSettings}>
      <summary>From your design brief</summary>
      <p>{preference}</p>
      {memoraSizeOptions.includes(preferredSize) && value !== preferredSize &&
        <button type="button" className={styles.link} onClick={() => choose(preferredSize)}>Use this size preference</button>}
    </details>}
    <p className={styles.note}>{issue ?? (required ? "Choose a size supported by the selected metal." : value ? "MEMORA Vietnam chart · Fit subject to confirmation."
      : "Unsure? Confirm your size later with your jeweler.")}</p>
  </form>;
}
