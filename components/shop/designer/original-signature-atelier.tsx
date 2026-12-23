"use client";

import Image from "next/image";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { demoFonts, demoTextLimit, inspectOriginalEngravingText, serviceNames } from "@/lib/catalog/signature-demo";
import { originalEngravingServices } from "@/lib/catalog/original-shape-session";
import type { EngravingService } from "@/lib/catalog/mf01-configuration";
import type { EngravingTool } from "@/lib/design-geometry/engraving-operations";
import type { ConfigurationCommit } from "./private-shape-workbench";
import { measureEngravingArtwork } from "@/lib/design-geometry/engraving-artwork";
import type { SurfaceEngraving } from "@/lib/design-geometry/surface-placements";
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
  return inspectOriginalEngravingText(editor.text, editor.side === "inner" ? "inside" : "shoulder", editor.font);
}

export function signatureSpecification(editor: SignatureEditor, hasScale: boolean): EngravingTool["engraving"] | undefined {
  const isText = editor.service === "TEXT";
  if (isText && signatureTextResult(editor).state !== "valid") return;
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

export function OriginalSignatureAtelier({ services, marks, visibleMarks, editor, protectedMark, placing, canPlace, areas, hasScale,
  canUndo, recordingDeferred, textFor, onSaveService, onOpen, onNone, onEditor, onPlace, onRemoveMark, onRemoveService, onUndo }: {
  services?: readonly EngravingService[]; marks: readonly SurfaceEngraving[]; visibleMarks: readonly SurfaceEngraving[];
  editor?: SignatureEditor; protectedMark?: SurfaceEngraving; placing: boolean; canPlace: boolean; areas: readonly SurfaceEngraving["side"][];
  hasScale: boolean; canUndo: boolean;
  recordingDeferred: boolean; textFor: (layout: string) => string | undefined;
  onSaveService?: () => void;
  onOpen: (service: EngravingService, mark?: SurfaceEngraving) => void; onNone: () => ConfigurationCommit;
  onEditor: (next: SignatureEditor) => void; onPlace: () => void;
  onRemoveMark: () => void; onRemoveService: () => void; onUndo: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const signatureId = useId();
  const [confirmNone, setConfirmNone] = useState(false);
  const [removeError, setRemoveError] = useState(false);
  const [managing, setManaging] = useState<EngravingService>();
  const management = useRef<HTMLElement>(null);
  const editorLayout = editor?.layout;
  useLayoutEffect(() => {
    if (editorLayout) heading.current?.focus({ preventScroll: true });
  }, [editorLayout]);

  function openLayout(service: EngravingService, mark?: SurfaceEngraving) {
    onOpen(service, mark);
  }

  if (!editor) return <div className={styles.gemScene} data-signature-mode="select">
    <div className={styles.signatureOptions} role="group" aria-label="Engraving services">
      {originalEngravingServices.map((service) => {
        const selected = services?.includes(service) ?? false;
        const layouts = marks.filter((mark) => mark.service === service);
        const review = layouts.some(({ id }) => !visibleMarks.some((mark) => mark.id === id));
        const protectedLayout = layouts.some(({ artwork }) => artwork.kind === "source-preview");
        const source = service === "FINGERPRINT" ? "Capture pending" : service === "SOUNDWAVE"
          ? recordingDeferred ? "Recording after deposit" : "Recording plan needed" : undefined;
        const status = !selected ? samples[service].note : [
          review ? "Layout needs review" : layouts.length > 1 ? `${layouts.length} ${protectedLayout ? "layouts" : "sample layouts"}`
            : protectedLayout ? "Protected source" : layouts.length ? `Sample · ${signatureSides[layouts[0].side]}` : "Layout open",
          !protectedLayout && source,
        ].filter(Boolean).join(" · ");
        const action = layouts.length > 1 ? "Manage" : layouts.length === 1 ? protectedLayout ? "Source details" : "Edit" : "Set up";
        const statusId = `${signatureId}-${service}`;
        return <button key={service} type="button" className={styles.signatureCard} data-signature-service={service}
          aria-label={`${action} ${serviceNames[service]}`} data-selected={selected || undefined}
          aria-describedby={statusId}
          aria-expanded={layouts.length > 1 ? managing === service : undefined}
          onClick={() => {
            if (layouts.length < 2) openLayout(service, layouts[0]);
            else if (managing === service) setManaging(undefined);
            else {
              setManaging(service);
              requestAnimationFrame(() => management.current?.scrollIntoView({ block: "nearest", behavior: "instant" }));
            }
          }}>
          <SignatureArtwork service={service} />
          <span><strong>{serviceNames[service]}</strong><small id={statusId}>{status}</small></span>
          <span className={styles.signatureAction}>{action}{selected ? <Check size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}</span>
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
    {managing && services?.includes(managing) && marks.filter(({ service }) => service === managing).length > 1 &&
      <section ref={management} aria-label={`${serviceNames[managing]} layouts`} className={styles.gemScene}>
      <h3>{serviceNames[managing]} layouts</h3>
      <ul className="grid gap-1">{marks.filter(({ service }) => service === managing).map((mark) => <li key={mark.id}>
        <button type="button" className={styles.signatureMark} data-signature-mark={mark.id} onClick={() => openLayout(mark.service, mark)}>
          <span>{signatureSides[mark.side]}<small>
            {mark.service === "TEXT" && mark.artwork.kind === "sample" && textFor(mark.layoutRevision) && <>“{textFor(mark.layoutRevision)}” · </>}
            {mark.artwork.kind === "source-preview" ? "Protected source" : "Sample placed"}
            {!visibleMarks.some(({ id }) => id === mark.id) && " · Needs review"}
          </small></span>
          <span>{mark.artwork.kind === "source-preview" ? "Source details" : "Edit"} <ChevronRight size={14} aria-hidden /></span>
        </button>
      </li>)}</ul>
      {areas.length > 0 && <button type="button" className={styles.link} onClick={() => openLayout(managing)}>Add another engraving</button>}
    </section>}
    {canUndo && <button type="button" className={styles.link} onClick={onUndo}>Undo engraving change</button>}
  </div>;

  const { service } = editor;
  const textResult = service === "TEXT" && !protectedMark ? signatureTextResult(editor) : undefined;
  const textState = textResult?.state;
  const textIssue = textState === "lines" ? "Use one line or two non-empty lines."
    : textState === "invalid-glyph" ? "Use supported Latin letters, numbers or punctuation."
      : textState === "too-long" ? `Use at most ${demoTextLimit} characters.` : undefined;
  const change = (next: Partial<SignatureEditor>) => onEditor({ ...editor, ...next });
  return <div key={service} className={styles.gemScene} data-signature-mode={placing ? "place" : "edit"}>
    <h3 ref={heading} tabIndex={-1} className={styles.signatureHeading}>{samples[service].title}</h3>
    {protectedMark ? <section className={styles.intent} aria-label="Protected engraving details">
      <p>{signatureSides[protectedMark.side]} · Protected source</p>
      <p>MEMORA reviews the source and layout through the authorized personalization workflow.</p>
      {!visibleMarks.some(({ id }) => id === protectedMark.id) && <p>This placement needs technical review.</p>}
      {areas.length > 0 && <button type="button" className={styles.link} onClick={() => onOpen(service)}>Add another engraving</button>}
      {services?.includes(service) && <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={onRemoveService}>Remove service</button>}
    </section> : placing ? <>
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
        <fieldset className="grid gap-1"><legend className="font-semibold">Recording plan</legend>
          <label className="flex min-h-11 items-center gap-2"><input type="radio" className="accent-ring-primary" name="original-recording-plan" checked={!editor.recordingLater}
            onChange={() => change({ recordingLater: false })} /> Leave timing open</label>
          <label className="flex min-h-11 items-center gap-2"><input type="radio" className="accent-ring-primary" name="original-recording-plan" checked={editor.recordingLater}
            onChange={() => change({ recordingLater: true })} /> Provide recording after deposit</label>
        </fieldset>
      </div>}
      {service === "TEXT" && <>
        <label className={styles.gemField}>Your words
          <textarea rows={2} maxLength={160} className={styles.signatureInput} value={editor.text} onChange={(event) => change({ text: event.target.value })}
            placeholder="A name, a date, a few words…" aria-label="Engraving text" aria-invalid={Boolean(textIssue)}
            aria-describedby="studio-signature-text-status" />
        </label>
        <div id="studio-signature-text-status" className={styles.signatureCounter}>
          <span className={textIssue ? styles.errorText : styles.note} role="status">{textIssue}</span>
          <span>{textResult?.count ?? 0} / {demoTextLimit} characters</span>
        </div>
        <fieldset className={styles.gemField}><legend>Lettering</legend><div className={styles.signatureSpecimens}>{(["serif", "sans"] as const).map((font) =>
          <button key={font} type="button" className={styles.signatureOption} aria-label={demoFonts[font]} aria-pressed={editor.font === font} onClick={() => change({ font })}>
            <span className={styles.signatureText} data-font={font}>{editor.text.trim() ? editor.text : "Always yours"}</span>
            <span>{demoFonts[font]} {editor.font === font && <Check size={14} aria-hidden />}</span>
          </button>)}</div></fieldset>
      </>}
      <fieldset className={styles.gemField}><legend>Placement area</legend>
        {editor.moving && areas.length > 0 && !areas.includes(editor.side) &&
          <p className={styles.note}>The saved {signatureSides[editor.side].toLowerCase()} needs review. Choose an available area, then move the engraving.</p>}
        <div className={styles.signatureAreas}>
        {areas.map((side) =>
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
      {!areas.length && <p className={styles.note}>A ring surface with a recognized band is required to place this layout.</p>}
      <div className={styles.quietActions}>
        {editor.moving && <button type="button" className={styles.link} disabled={!canPlace} onClick={onPlace}>Move engraving</button>}
        {editor.moving && areas.length > 0 && <button type="button" className={styles.link} onClick={() => onOpen(service)}>Add another engraving</button>}
      {(service === "SOUNDWAVE" || service === "FINGERPRINT" && !editor.moving) && onSaveService &&
          <button type="button" className={styles.link} onClick={onSaveService}>Save service preference</button>}
      </div>
      {editor.moving ? <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={onRemoveMark}>Remove engraving</button>
        : services?.includes(service) && <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={onRemoveService}>Remove service</button>}
      {editor.moving && services?.includes(service) &&
        <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={onRemoveService}>Remove service</button>}
    </>}
  </div>;
}

function SignatureArtwork({ service }: { service: EngravingService }) {
  return <span className={styles.signatureThumb} data-service={service}>
    <Image src={samples[service].image} alt="" width={160} height={120} loading="eager" unoptimized />
    {service === "TEXT" && <span aria-hidden>Aa</span>}
  </span>;
}
