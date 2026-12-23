"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { demoFonts, demoTextCount, demoTextLimit, serviceNames, validateDemoText } from "@/lib/catalog/signature-demo";
import { originalEngravingServices } from "@/lib/catalog/original-shape-session";
import type { EngravingService } from "@/lib/catalog/mf01-configuration";
import type { EngravingTool } from "@/lib/design-geometry/engraving-operations";
import type { ConfigurationCommit } from "./private-shape-workbench";
import { measureEngravingArtwork } from "@/lib/design-geometry/engraving-artwork";
import type { SurfaceEngraving } from "@/lib/design-geometry/surface-placements";
import { studioSelection } from "./editorial/studio-controls";
import styles from "./ivory-creation.module.css";

const samples = {
  FINGERPRINT: { image: "/showcase/atelier/mark-fingerprint.webp", note: "A trace of someone close.", title: "Your fingerprint." },
  SOUNDWAVE: { image: "/showcase/atelier/mark-soundwave.webp", note: "Turn a recording into a waveform.", title: "A sound to remember." },
  TEXT: { image: "/showcase/atelier/mark-blank.webp", note: "Letters and dates in your own words.", title: "In your own words." },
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

export function OriginalSignatureAtelier({ services, marks, visibleMarks, editor, placing, canPlace, outsideOnly, hasScale,
  canUndo, recordingDeferred, textFor, onSaveService, onOpen, onNone, onEditor, onPlace, onRemoveMark, onRemoveService, onUndo }: {
  services?: readonly EngravingService[]; marks: readonly SurfaceEngraving[]; visibleMarks: readonly SurfaceEngraving[];
  editor?: SignatureEditor; placing: boolean; canPlace: boolean; outsideOnly: boolean; hasScale: boolean; canUndo: boolean;
  recordingDeferred: boolean; textFor: (layout: string) => string | undefined;
  onSaveService: () => void;
  onOpen: (service: EngravingService, mark?: SurfaceEngraving) => void; onNone: () => ConfigurationCommit;
  onEditor: (next: SignatureEditor) => void; onPlace: () => void;
  onRemoveMark: () => void; onRemoveService: () => void; onUndo: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [confirmNone, setConfirmNone] = useState(false);
  const [removeError, setRemoveError] = useState(false);
  const editorService = editor?.service;
  useLayoutEffect(() => {
    if (editorService) heading.current?.focus({ preventScroll: true });
  }, [editorService]);

  if (!editor) return <div className={styles.gemScene} data-signature-mode="select">
    <div className={styles.signatureOptions} role="group" aria-label="Engraving services">
      {originalEngravingServices.map((service) => {
        const selected = services?.includes(service) ?? false;
        const layouts = marks.filter((mark) => mark.service === service);
        const review = layouts.some(({ id }) => !visibleMarks.some((mark) => mark.id === id));
        const status = !selected ? samples[service].note : review ? "Layout needs review"
          : layouts.length ? service === "FINGERPRINT" ? "Sample placed · Capture pending"
            : service === "SOUNDWAVE" && recordingDeferred ? "Sample placed · Recording later" : "Sample layout placed"
            : service === "SOUNDWAVE" && recordingDeferred ? "Recording after deposit" : "Selected · Layout open";
        return <button key={service} type="button" className={styles.signatureCard} data-signature-service={service} aria-label={`Set up ${serviceNames[service]}`} aria-pressed={selected}
          onClick={() => onOpen(service)}>
          <SignatureArtwork service={service} />
          <span><strong>{serviceNames[service]}</strong><small>{status}</small></span>{selected ? <Check size={17} aria-hidden /> : <ChevronRight size={17} aria-hidden />}
        </button>;
      })}
      {services?.length ? <Dialog open={confirmNone} onOpenChange={(open) => { setConfirmNone(open); setRemoveError(false); }}>
        <DialogTrigger asChild><button type="button" className={styles.link}>No engraving</button></DialogTrigger>
        <DialogContent appearance="luminous">
          <DialogTitle>Continue without engraving?</DialogTitle>
          <DialogDescription>This removes the services from your active design. Saved layouts stay with this revision and can be restored with Undo.</DialogDescription>
          {removeError && <p role="alert">Your draft changed. The active services are still saved.</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="customer-secondary" onClick={() => setConfirmNone(false)}>Keep engravings</Button>
            <Button type="button" variant="destructive" onClick={() => {
              if (onNone() === "rejected") setRemoveError(true);
              else setConfirmNone(false);
            }}>Use no engraving</Button>
          </div>
        </DialogContent>
      </Dialog> : <button type="button" className={styles.link} aria-pressed={services?.length === 0} onClick={onNone}>
        No engraving {services?.length === 0 && <Check size={14} aria-hidden />}
      </button>}
    </div>
    {!!marks.length && <section aria-label="Engraving marks" className={styles.gemScene}>
      <h3>{marks.length} {marks.length === 1 ? "mark" : "marks"}</h3>
      <ul className="grid gap-1">{marks.map((mark) => <li key={mark.id}>
        <button type="button" className={styles.signatureMark} data-signature-mark={mark.id} onClick={() => onOpen(mark.service, mark)}>
          <SignatureArtwork service={mark.service} />
          <span>{serviceNames[mark.service]}<small>
            {mark.service === "TEXT" && textFor(mark.layoutRevision) && <>“{textFor(mark.layoutRevision)}” · </>}
            {signatureSides[mark.side]} · {mark.artwork.kind === "source-preview" ? "Protected source"
              : mark.service === "SOUNDWAVE" && recordingDeferred ? "Recording after deposit" : "Sample placed"}
            {!visibleMarks.some(({ id }) => id === mark.id) && " · Needs review"}
          </small></span>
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
    <h3 ref={heading} tabIndex={-1} className={styles.signatureHeading}>{samples[service].title}</h3>
    {placing ? <>
      <p>{signatureSides[editor.side]} · {hasScale ? `${editor.width.toFixed(1)} mm requested` : "Visual width"}</p>
      <p className={styles.note}>Choose a spot on the selected surface. The outline follows the curve of the band.</p>
    </> : <>
      {service !== "TEXT" && <figure className={styles.signatureArtwork}>
        <SignatureArtwork service={service} />
        <figcaption>Sample preview</figcaption>
      </figure>}
      {service === "FINGERPRINT" && <p className={styles.note}>Your fingerprint will be captured in store after your deposit.</p>}
      {service === "SOUNDWAVE" && <div className={styles.gemField}>
        <p className={styles.note}>Recording upload is unavailable at this stage.</p>
        <button type="button" className={studioSelection} aria-pressed={editor.recordingLater}
          onClick={() => change({ recordingLater: !editor.recordingLater })}>Provide recording after deposit</button>
      </div>}
      {service === "TEXT" && <>
        <label className={styles.gemField}>Your words
          <textarea rows={2} maxLength={160} className={styles.signatureInput} value={editor.text} onChange={(event) => change({ text: event.target.value })}
            placeholder="A name, a date, a few words…" aria-label="Engraving text" aria-invalid={Boolean(editor.text && textState !== "valid")}
            aria-describedby="studio-signature-text-status" />
        </label>
        <p id="studio-signature-text-status" className={styles.note}>{demoTextCount(editor.text)} / {demoTextLimit} characters
          {textState === "invalid-glyph" && " · Use supported characters on one or two lines."}{textState === "too-long" && " · Shorten your text to preview it."}</p>
        <fieldset className={styles.gemField}><legend>Lettering</legend><div className={styles.signatureSpecimens}>{(["serif", "sans"] as const).map((font) =>
          <button key={font} type="button" className={styles.signatureOption} aria-label={demoFonts[font]} aria-pressed={editor.font === font} onClick={() => change({ font })}>
            <span className={styles.signatureText} data-font={font}>{editor.text.trim() || "Always yours"}</span>
            <span>{demoFonts[font]} {editor.font === font && <Check size={14} aria-hidden />}</span>
          </button>)}</div></fieldset>
      </>}
      <fieldset className={styles.gemField}><legend>Placement area</legend><div className="flex flex-wrap gap-2">
        {(["outer", "inner", "side"] as const).filter((side) => !outsideOnly || side === "outer").map((side) =>
          <button key={side} type="button" className={styles.signatureOption} aria-pressed={editor.side === side} onClick={() => change({ side })}>
            <span className={styles.signatureZone} data-zone={side} aria-hidden />{signatureSides[side]}
            {editor.side === side && <Check size={14} aria-hidden />}
          </button>)}
      </div></fieldset>
      <label className={styles.gemField}><span className={styles.sizeCaption}><span>Engraving width</span>
        <output>{hasScale ? `${editor.width.toFixed(1)} mm requested` : `${(editor.width / .36).toFixed(1)}% visual`}</output></span>
        <input className={styles.stoneSlider} type="range" min={previewWidth.minimum} max={previewWidth.maximum} step={previewWidth.step} value={editor.width} aria-label="Engraving width"
          aria-valuetext={hasScale ? `${editor.width.toFixed(1)} millimetres requested` : `${(editor.width / .36).toFixed(1)} percent visual width`}
          onChange={(event) => change({ width: event.currentTarget.valueAsNumber })} />
      </label>
      <p className={styles.note}>Preview width range. The jeweler reviews sizing and compatibility.</p>
      {!canPlace && (service !== "TEXT" || textState === "valid") && <p className={styles.note}>A supported ring surface is required to place this layout.</p>}
      <div className={styles.quietActions}>
        {editor.moving && <button type="button" className={styles.link} disabled={!canPlace} onClick={onPlace}>Move engraving</button>}
        {(service === "SOUNDWAVE" || service === "FINGERPRINT" && !editor.moving) &&
          <button type="button" className={styles.link} onClick={onSaveService}>Save service preference</button>}
      </div>
      {editor.moving ? <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={onRemoveMark}>Remove engraving</button>
        : services?.includes(service) && <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={onRemoveService}>Remove service</button>}
    </>}
  </div>;
}

function SignatureArtwork({ service }: { service: EngravingService }) {
  return <span className={styles.signatureThumb} data-service={service}>
    <Image src={samples[service].image} alt="" width={160} height={120} loading="eager" unoptimized />
    {service === "TEXT" && <span aria-hidden>Aa</span>}
  </span>;
}
