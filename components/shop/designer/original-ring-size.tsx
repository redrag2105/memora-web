"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { OperationalDialog } from "@/components/ui/folio-dialogs";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { storefrontLinks } from "@/lib/ui/storefront-links";
import { memoraSizeMeasurements, memoraSizeOptions } from "@/lib/catalog/memora-size-measurements";
import { studioSizeNumber } from "@/lib/catalog/studio-size";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import type { ConfigurationCommit, PendingSurfaceEdit } from "./editorial/studio-pending-edit";
import styles from "./ivory-creation.module.css";

const referenceIndex = memoraSizeOptions.indexOf("13");

export function OriginalRingSize({ id, value, preference, onChoose, onContinue, onPendingEdit, sizes = memoraSizeOptions,
  validateSize, issue }: {
  id: string;
  value: string;
  preference?: string;
  onChoose: (size: string) => ConfigurationCommit;
  onContinue: () => void;
  onPendingEdit: (edit?: PendingSurfaceEdit) => void;
  sizes?: readonly string[];
  validateSize?: (value: string) => boolean;
  issue?: string;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const guideTitle = useRef<HTMLHeadingElement>(null);
  const guideTable = useRef<HTMLDivElement>(null);
  const errorId = useId();
  const [draft, setDraft] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const [rejected, setRejected] = useState(false);
  const selected = sizes.indexOf(value);
  const proposed = draft?.trim() ? String(studioSizeNumber(draft)) : "";
  const valid = Boolean(proposed && (validateSize?.(proposed) ?? sizes.includes(proposed)));
  const displayedSize = valid ? proposed : value;
  const displayedIndex = sizes.indexOf(displayedSize);
  const centered = displayedIndex < 0 ? Math.min(sizes.length - 1, referenceIndex) : displayedIndex;
  const measurements = memoraSizeMeasurements[Number(displayedSize)];
  const minimum = Number(sizes[0]);
  const maximum = Number(sizes.at(-1));
  const fraction = displayedSize && maximum > minimum ? (Number(displayedSize) - minimum) / (maximum - minimum) : .5;
  const radius = 43 + 22 * Math.max(0, Math.min(1, fraction));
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
    if (draft === undefined) {
      const selectedSizeValid = Boolean(value && (validateSize?.(value) ?? sizes.includes(value)));
      if (!selectedSizeValid && showError) setInvalid(true);
      return selectedSizeValid;
    }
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
  return <form id={id} tabIndex={-1} className={styles.fitForm} onSubmit={(event) => {
    event.preventDefault();
    if (applyInput()) onContinue();
    else field.current?.focus();
  }}>
    <div className={styles.fitEntry}>
      <dl className={styles.fitMeasurement} aria-live="polite"><dt>Inner circumference</dt><dd>{measurements ? `${measurements[0]} mm` : "—"}</dd></dl>
      <div className={styles.fitDial}>
      <svg viewBox="0 0 144 144" aria-hidden="true">
        <circle className={styles.fitRing} cx="72" cy="72" r={radius} />
        <circle className={styles.fitRingEdge} cx="72" cy="72" r={radius - 4} />
      </svg>
      <label htmlFor={`${id}-value`} className="sr-only">Ring size</label>
      <input ref={field} id={`${id}-value`} data-studio-size-readout="" className={styles.sizeReadout} type="text" inputMode="decimal"
        autoComplete="off" maxLength={12} placeholder="—" value={draft ?? value}
        aria-required="true"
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
      <dl className={styles.fitMeasurement} aria-live="polite"><dt>Inner diameter</dt><dd>{measurements ? `${measurements[1]} mm` : "—"}</dd></dl>
    </div>
    {(invalid || rejected) && <p id={errorId} className={styles.sizeIssue} role="alert">
      {rejected ? "This size could not be saved. Your saved size is unchanged." : "Choose or enter a supported ring size to continue."}
    </p>}
    {!invalid && !rejected && draft !== undefined && proposed !== value && <p className={styles.note}>
      Press Enter or Continue to confirm this size.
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

    <div className={styles.fitLinks}>
      <OperationalDialog atelierMotion size="selection" title={<>Ring <em>size guide</em></>} contentClassName={styles.sizeGuideDialog}
        description="Measure the inside diameter of a ring that fits, then find the closest size."
        titleRef={guideTitle}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          guideTitle.current?.focus({ preventScroll: true });
          const table = guideTable.current;
          const row = table?.querySelector("[data-selected]");
          if (!table || !row) return;
          const bounds = table.getBoundingClientRect();
          const selectedBounds = row.getBoundingClientRect();
          if (selectedBounds.bottom > bounds.bottom) {
            const headingHeight = table.querySelector("thead")?.getBoundingClientRect().height ?? 0;
            table.scrollTop += selectedBounds.top - bounds.top - headingHeight;
          }
        }}
        trigger={<button type="button" className={styles.quietLink}>Size guide</button>}
        actions={<StorefrontLink href={storefrontLinks.sizing.href} target="_blank" rel="noopener noreferrer" className={styles.sizeGuideLink}>
          How to measure <span className={styles.sizeGuideArrow}><ArrowRight size={16} aria-hidden="true" /></span><span className="sr-only"> (opens in a new tab)</span>
        </StorefrontLink>}>
          <div ref={guideTable} className={styles.sizeGuideTable} role="region" aria-label="Ring size chart" data-lenis-prevent tabIndex={0}>
            <table>
              <caption className="sr-only">MEMORA ring sizes and inside measurements</caption>
              <thead><tr><th scope="col">Size</th><th scope="col">Diameter</th><th scope="col">Circumference</th></tr></thead>
              <tbody>{memoraSizeOptions.map((size) => {
                const measure = memoraSizeMeasurements[Number(size)];
                return measure && <tr key={size} data-selected={size === value || undefined}>
                  <th scope="row">{size}{size === value && <span className={styles.sizeGuideSelected}>Selected</span>}</th>
                  <td>{measure[1]} mm</td><td>{measure[0]} mm</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
      </OperationalDialog>
    </div>
    {preference && <details className={styles.placementSettings}>
      <summary>From your design brief</summary>
      <p>{preference}</p>
      {memoraSizeOptions.includes(preferredSize) && value !== preferredSize &&
        <button type="button" className={styles.link} onClick={() => choose(preferredSize)}>Use this size preference</button>}
    </details>}
    <p className={styles.fitNote}>{issue ?? (displayedSize && !measurements ? "Measurements for this catalog size are unavailable."
      : "MEMORA Vietnam chart · Fit subject to confirmation.")}</p>
  </form>;
}
