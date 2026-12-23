"use client";

import Image from "next/image";
import { Check, ChevronRight, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { demoFonts, demoTextCount, demoTextLimit, serviceNames, validateDemoText } from "@/lib/catalog/signature-demo";
import { originalEngravingServices } from "@/lib/catalog/original-shape-session";
import type { EngravingService } from "@/lib/catalog/mf01-configuration";
import type { EngravingTool } from "@/lib/design-geometry/engraving-operations";
import { measureEngravingArtwork } from "@/lib/design-geometry/engraving-artwork";
import type { SurfaceEngraving } from "@/lib/design-geometry/surface-placements";
import { studioSelection } from "./editorial/studio-controls";
import styles from "./ivory-creation.module.css";

const samples = {
  FINGERPRINT: { image: "/showcase/atelier/mark-fingerprint.webp", note: "A fingerprint motif. In-store capture after deposit." },
  SOUNDWAVE: { image: "/showcase/atelier/mark-soundwave.webp", note: "Turn a recording into a waveform." },
  TEXT: { image: null, note: "Letters and dates in your own words." },
} as const;

export const signatureSides = { outer: "Outer band", inner: "Inner band", side: "Side edge" } as const;
const previewWidth = { version: "atelier-samples-v1", minimum: 1, maximum: 5, step: .1 } as const;
export type SignatureEditor = { service: EngravingService; side: SurfaceEngraving["side"]; width: number;
  font: keyof typeof demoFonts; text: string; layout: string; moving?: string; recordingLater: boolean };

export function newSignatureEditor(service: EngravingService, outsideOnly: boolean, mark?: SurfaceEngraving,
  text = "", recordingLater = false): SignatureEditor {
  return { service, side: mark?.side ?? (service === "TEXT" && !outsideOnly ? "inner" : "outer"),
    width: mark?.requestedWidthMm ?? (mark?.dimensions.unit === "normalized" ? mark.dimensions.width * 36 : 2.5),
    font: mark?.fontId === "sans" ? "sans" : "serif", text, layout: crypto.randomUUID(), moving: mark?.id, recordingLater };
}

function signatureTextResult(editor: SignatureEditor) {
  const lines = editor.text.split("\n");
  if (lines.length > 2 || lines.some((line) => lines.length > 1 && !line.trim())) return "invalid-glyph";
  const zone = editor.side === "inner" ? "inside" : "shoulder";
  return validateDemoText({ service: "TEXT", zone, font: editor.font, text: lines.join(" "), prepared: false }).state;
}

export function signatureSpecification(editor: SignatureEditor, hasScale: boolean): EngravingTool["engraving"] | undefined {
  const isText = editor.service === "TEXT";
  if (isText && signatureTextResult(editor) !== "valid") return;
  const width = editor.width / 36;
  const textArt = isText ? measureEngravingArtwork(editor.text, editor.font) : undefined;
  if (isText && !textArt) return;
  const aspect = textArt ? textArt.canvas.height / textArt.canvas.width : editor.service === "FINGERPRINT" ? 1 : .25;
  return { service: editor.service, side: editor.side, zoneId: editor.side, layoutRevision: editor.layout,
    fontId: isText ? editor.font : undefined,
    artwork: { kind: "sample", ref: editor.service.toLowerCase(), version: previewWidth.version },
    requestedWidthMm: hasScale ? editor.width : undefined,
    dimensions: { unit: "normalized", width, length: width * aspect, depth: .009 } };
}

export function OriginalSignatureAtelier({ services, marks, visibleMarks, editor, placing, canPlace, canApply, outsideOnly, hasScale,
  canUndo, onSaveService, onOpen, onNone, onEditor, onPlace, onApply, onExit, onRemoveMark, onRemoveService, onUndo, onKeyboardPlace }: {
  services?: readonly EngravingService[]; marks: readonly SurfaceEngraving[]; visibleMarks: readonly SurfaceEngraving[];
  editor?: SignatureEditor; placing: boolean; canPlace: boolean; canApply: boolean; outsideOnly: boolean; hasScale: boolean; canUndo: boolean;
  onSaveService: () => void;
  onOpen: (service: EngravingService, mark?: SurfaceEngraving) => void; onNone: () => void;
  onEditor: (next: SignatureEditor) => void; onPlace: () => void; onApply: () => void; onExit: () => void;
  onRemoveMark: () => void; onRemoveService: () => void; onUndo: () => void; onKeyboardPlace: () => void;
}) {
  if (!editor) return <div className={styles.gemScene} data-signature-mode="select">
    <div className={styles.signatureOptions} role="group" aria-label="Engraving services">
      {originalEngravingServices.map((service) => {
        const { image, note } = samples[service];
        const selected = services?.includes(service) ?? false;
        return <button key={service} type="button" className={styles.signatureCard} aria-label={`Set up ${serviceNames[service]}`} aria-pressed={selected}
          onClick={() => onOpen(service)}>
          <span className={styles.signatureThumb}>{image ? <Image src={image} alt="" width={120} height={90} /> : <Type size={23} aria-hidden />}</span>
          <span><strong>{serviceNames[service]}</strong><small>{note}</small></span>{selected ? <Check size={17} aria-hidden /> : <ChevronRight size={17} aria-hidden />}
        </button>;
      })}
      <button type="button" className={styles.link} aria-pressed={services?.length === 0} onClick={onNone}>No engraving {services?.length === 0 && <Check size={14} aria-hidden />}</button>
    </div>
    {!!marks.length && <section aria-label="Engraving marks" className={styles.gemScene}>
      <h3>{marks.length} {marks.length === 1 ? "mark" : "marks"}</h3>
      <ul className="grid gap-1">{marks.map((mark) => <li key={mark.id}>
        <button type="button" className={styles.signatureMark} onClick={() => onOpen(mark.service, mark)}>
          <span>{serviceNames[mark.service]}<small>{signatureSides[mark.side]}{!visibleMarks.some(({ id }) => id === mark.id) && " · Needs review"}</small></span>
          <span>{mark.artwork.kind === "source-preview" ? "Source details" : "Edit"} <ChevronRight size={14} aria-hidden /></span>
        </button>
      </li>)}</ul>
    </section>}
    {canUndo && <button type="button" className={styles.link} onClick={onUndo}>Undo engraving change</button>}
  </div>;

  const { service } = editor;
  const textState = service === "TEXT" ? signatureTextResult(editor) : undefined;
  const change = (next: Partial<SignatureEditor>) => onEditor({ ...editor, ...next });
  return <div className={styles.gemScene} data-signature-mode={placing ? "place" : "edit"}>
    <h3>{serviceNames[service]}</h3>
    {placing ? <>
      <p>{signatureSides[editor.side]} · {hasScale ? `${editor.width.toFixed(1)} mm requested` : "Visual width"}</p>
      <p className={styles.note}>Choose a spot on the selected surface. The outline follows the curve of the band.</p>
      <Button type="button" variant="customer-secondary" size="customer" onClick={onKeyboardPlace}>Find a clear spot</Button>
      <button type="button" className={styles.link} onClick={onExit}>Cancel placement</button>
    </> : <>
      {service === "FINGERPRINT" && <p className={styles.note}>Sample fingerprint. MEMORA captures your fingerprint in-store after deposit.</p>}
      {service === "SOUNDWAVE" && <div className={styles.gemField}>
        <p className={styles.note}>Sample waveform. Early upload requires an authorized source service.</p>
        <button type="button" className={studioSelection} aria-pressed={editor.recordingLater}
          onClick={() => change({ recordingLater: !editor.recordingLater })}>Provide recording after deposit</button>
      </div>}
      {service === "TEXT" && <>
        <label className={styles.gemField}>Engraving text
          <textarea rows={2} maxLength={160} className={styles.signatureInput} value={editor.text} onChange={(event) => change({ text: event.target.value })}
            aria-invalid={Boolean(editor.text && textState !== "valid")} aria-describedby="studio-signature-text-status" />
        </label>
        <p id="studio-signature-text-status" className={styles.note}>{demoTextCount(editor.text)} / {demoTextLimit} characters
          {textState === "invalid-glyph" && " · Use supported characters on one or two lines."}{textState === "too-long" && " · Shorten your text to preview it."}</p>
        <fieldset className={styles.gemField}><legend>Font</legend><div className="flex flex-wrap gap-2">{(["serif", "sans"] as const).map((font) =>
          <button key={font} type="button" className={studioSelection} aria-pressed={editor.font === font} onClick={() => change({ font })}>{demoFonts[font]}</button>)}</div></fieldset>
        {textState === "valid" && <p className={`${styles.signatureText} whitespace-pre-line`} data-font={editor.font}>{editor.text}</p>}
      </>}
      <fieldset className={styles.gemField}><legend>Placement area</legend><div className="flex flex-wrap gap-2">
        {(["outer", "inner", "side"] as const).filter((side) => !outsideOnly || side === "outer").map((side) =>
          <button key={side} type="button" className={studioSelection} aria-pressed={editor.side === side} onClick={() => change({ side })}>{signatureSides[side]}</button>)}
      </div></fieldset>
      <label className={styles.gemField}><span className={styles.sizeCaption}><span>Engraving width</span>
        <output>{hasScale ? `${editor.width.toFixed(1)} mm` : `${(editor.width / .36).toFixed(1)}%`}</output></span>
        <input className={styles.stoneSlider} type="range" min={previewWidth.minimum} max={previewWidth.maximum} step={previewWidth.step} value={editor.width} aria-label="Engraving width"
          aria-valuetext={hasScale ? `${editor.width.toFixed(1)} millimetres requested` : `${(editor.width / .36).toFixed(1)} percent visual width`}
          onChange={(event) => change({ width: event.currentTarget.valueAsNumber })} />
      </label>
      <p className={styles.note}>Preview width range. The jeweler reviews sizing and compatibility.</p>
      <div className={styles.quietActions}>
        <Button type="button" variant="sculptural-studio" size="customer" disabled={editor.moving ? !canApply : !canPlace}
          onClick={editor.moving ? onApply : onPlace}>{editor.moving ? "Apply mark changes" : "Place engraving"}</Button>
        {editor.moving && <button type="button" className={styles.link} disabled={!canPlace} onClick={onPlace}>Move mark</button>}
        {(service === "SOUNDWAVE" || service === "FINGERPRINT" && !editor.moving) &&
          <button type="button" className={styles.link} onClick={onSaveService}>Save service preference</button>}
      </div>
      <div className={styles.quietActions}>
        <button type="button" className={styles.link} onClick={onExit}>Cancel</button>
        {editor.moving ? <button type="button" className={styles.link} onClick={onRemoveMark}>Remove mark</button>
          : services?.includes(service) && <button type="button" className={styles.link} onClick={onRemoveService}>Remove service</button>}
      </div>
    </>}
  </div>;
}
