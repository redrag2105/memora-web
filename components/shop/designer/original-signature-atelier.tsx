"use client";

import Image from "next/image";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { demoFonts, demoTextLimit, inspectOriginalEngravingText, serviceNames } from "@/lib/catalog/signature-demo";
import { signatureSides, type OriginalPersonalization } from "@/lib/catalog/original-personalization";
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

const previewWidth = { version: "atelier-samples-v1", minimum: 1, maximum: 5, step: .1 } as const;
export type SignatureEditor = { service: EngravingService; side: SurfaceEngraving["side"]; width: number;
  font: keyof typeof demoFonts; text: string; layout: string; moving?: string };

export function newSignatureEditor(service: EngravingService, outsideOnly: boolean, mark?: SurfaceEngraving, text = ""): SignatureEditor {
  return { service, side: mark?.side ?? (service === "TEXT" && !outsideOnly ? "inner" : "outer"),
    width: mark?.requestedWidthMm ?? (mark?.dimensions.unit === "normalized" ? mark.dimensions.width * 36 : 2.5),
    font: mark?.fontId === "sans" ? "sans" : "serif", text, layout: crypto.randomUUID(), moving: mark?.id };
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

export function OriginalSignatureAtelier({ presentation, editor, protectedMark, placing, canPlace, areas, scale, surfaceStatus,
  managing, setManaging, recordingDraft, onRecordingDraft, onOpenRecording, canUndo, textFor, onSaveService, onOpen, onNone, onEditor, onPlace, onRemoveMark, onRemoveService, onUndo }: {
  presentation: OriginalPersonalization;
  editor?: SignatureEditor; protectedMark?: SurfaceEngraving; placing: boolean; canPlace: boolean; areas: readonly SurfaceEngraving["side"][];
  scale: "verified" | "estimated" | "unavailable"; surfaceStatus: "model" | "analyzing" | "unsupported" | "ready";
  managing?: EngravingService; setManaging: (service?: EngravingService) => void;
  recordingDraft?: boolean; onRecordingDraft: (value: boolean) => void; onOpenRecording: () => void;
  canUndo: boolean; textFor: (layout: string) => string | undefined;
  onSaveService?: () => void;
  onOpen: (service: EngravingService, mark?: SurfaceEngraving) => void; onNone: () => ConfigurationCommit;
  onEditor: (next: SignatureEditor) => void; onPlace: () => void;
  onRemoveMark: () => void; onRemoveService: (service: EngravingService) => ConfigurationCommit; onUndo: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const signatureId = useId();
  const [removal, setRemoval] = useState<EngravingService | "all">();
  const [removeError, setRemoveError] = useState(false);
  const removalOpener = useRef<HTMLElement>(null);
  const management = useRef<HTMLElement>(null);
  const sourcePlanOpen = recordingDraft !== undefined;
  const editorLayout = sourcePlanOpen ? "recording" : editor && `${editor.layout}:${placing ? "place" : "edit"}`;
  useLayoutEffect(() => {
    if (editorLayout) heading.current?.focus({ preventScroll: true });
  }, [editorLayout]);

  const { selected } = presentation;
  const soundwave = presentation.services.find(({ service }) => service === "SOUNDWAVE");
  const managed = presentation.services.find(({ service }) => service === managing && selected?.includes(service));
  const current = presentation.services.find(({ service }) => service === editor?.service);
  const removing = presentation.services.find(({ service }) => service === removal);
  const hasScale = scale !== "unavailable";
  const widthUnit = scale === "estimated" ? "mm estimated" : "mm requested";
  function confirmRemoval(target: EngravingService | "all") {
    removalOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setRemoval(target);
  }
  function removeService(service: EngravingService) {
    const layouts = presentation.services.find((item) => item.service === service)?.layouts ?? [];
    if (layouts.length > 1 || layouts.some((item) => item.protected)) confirmRemoval(service);
    else onRemoveService(service);
  }

  const confirmation = <Dialog open={Boolean(removal)} onOpenChange={(open) => {
    if (!open) { setRemoval(undefined); setRemoveError(false); }
  }}>
    <DialogContent appearance="luminous" onCloseAutoFocus={(event) => {
      event.preventDefault();
      removalOpener.current?.focus({ preventScroll: true });
    }}>
      <DialogTitle>{removing ? `Remove ${removing.name}?` : "Continue without engraving?"}</DialogTitle>
      <DialogDescription>{removing
        ? `This removes the service and its ${removing.layouts.length} active ${removing.layouts.length === 1 ? "layout" : "layouts"} from this design. Protected source records are retained. You can restore the selection with Undo.`
        : "This removes engraving services and their active layouts from this design. Protected source records are retained. You can restore the selection with Undo."}</DialogDescription>
      {removeError && <p role="alert">Your draft changed. The active services are still saved.</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="customer-secondary" onClick={() => { setRemoval(undefined); setRemoveError(false); }}>Keep engravings</Button>
        <Button type="button" variant="destructive" onClick={() => {
          const outcome = removal === "all" ? onNone() : removal && onRemoveService(removal);
          if (outcome === "rejected") setRemoveError(true);
          else {
            if (removal !== "all") removalOpener.current = null;
            setRemoval(undefined);
            setRemoveError(false);
          }
        }}>{removing ? "Remove service and layouts" : "Use no engraving"}</Button>
      </div>
    </DialogContent>
  </Dialog>;

  if (sourcePlanOpen) return <div className={styles.gemScene} data-signature-mode="recording">
    <h3 ref={heading} tabIndex={-1} className={styles.signatureHeading}>Your recording plan.</h3>
    <p className={styles.note}>This applies to SoundWave on this ring. Upload is unavailable at this stage.</p>
    <fieldset className={styles.recordingOptions}><legend className="sr-only">Recording timing</legend>
      <label><input type="radio" name={signatureId} checked={recordingDraft} onChange={() => onRecordingDraft(true)} />
        Provide recording after deposit</label>
      <label><input type="radio" name={signatureId} checked={!recordingDraft} onChange={() => onRecordingDraft(false)} />
        Decide later</label>
    </fieldset>
  </div>;

  if (!editor) return <div className={styles.gemScene} data-signature-mode={managed ? "manage" : "select"}>
    <div className={styles.signatureOptions} role="group" aria-label="Engraving services">
      {presentation.services.map(({ service, layouts, selected: chosen, protectedSource, layout, source, needsReview }) => {
        const status = !chosen ? samples[service].note : [layout, source, needsReview && "Placement needs review"].filter(Boolean).join(" · ");
        const action = layouts.length > 1 ? "Manage" : layouts.length === 1 ? protectedSource ? "Source details" : "Edit" : "Set up";
        const statusId = `${signatureId}-${service}`;
        return <button key={service} type="button" className={styles.signatureCard} data-signature-service={service}
          aria-label={`${action} ${serviceNames[service]}`} data-selected={chosen || undefined}
          aria-describedby={statusId}
          aria-expanded={layouts.length > 1 ? managing === service : undefined}
          onClick={() => {
            if (layouts.length < 2) onOpen(service, layouts[0]?.mark);
            else if (managing === service) setManaging(undefined);
            else {
              setManaging(service);
              requestAnimationFrame(() => management.current?.scrollIntoView({ block: "nearest", behavior: "instant" }));
            }
          }}>
          <SignatureArtwork service={service} />
          <span><strong>{serviceNames[service]}</strong><small id={statusId}>{status}</small></span>
          <span className={styles.signatureAction}>{action}{chosen && <Check size={14} aria-hidden />}</span>
        </button>;
      })}
      {soundwave?.selected && !soundwave.protectedSource &&
        <button type="button" data-recording-plan className={styles.link} onClick={onOpenRecording}>Recording timing</button>}
      <button type="button" className={styles.link} aria-pressed={selected?.length === 0}
        onClick={() => selected?.length ? confirmRemoval("all") : onNone()}>
        No engraving {selected?.length === 0 && <Check size={14} aria-hidden />}
      </button>
    </div>
    {managed && managed.layouts.length > 1 &&
      <section ref={management} aria-label={`${managed.name} layouts`} className={styles.gemScene}>
      <h3>{managed.name} layouts</h3>
      <ul className="grid gap-1">{managed.layouts.map(({ mark, protected: locked, needsReview }) => <li key={mark.id}>
        <button type="button" className={styles.signatureMark} data-signature-mark={mark.id} onClick={() => onOpen(mark.service, mark)}>
          <span>{signatureSides[mark.side]}<small>
            {mark.service === "TEXT" && mark.artwork.kind === "sample" && textFor(mark.layoutRevision) && <>“{textFor(mark.layoutRevision)}” · </>}
            {mark.artwork.kind === "source-preview" ? "Protected source" : "Sample placed"}
            {needsReview && " · Needs review"}
          </small></span>
          <span>{locked ? "Source details" : "Edit"}</span>
        </button>
      </li>)}</ul>
      <div className={styles.quietActions}>
        {areas.length > 0 && <button type="button" className={styles.link} onClick={() => onOpen(managed.service)}>Add another engraving</button>}
        <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={() => removeService(managed.service)}>Remove service</button>
      </div>
    </section>}
    {canUndo && <button type="button" className={styles.link} onClick={onUndo}>Undo engraving change</button>}
    {confirmation}
  </div>;

  const { service } = editor;
  const textResult = service === "TEXT" && !protectedMark ? signatureTextResult(editor) : undefined;
  const textState = textResult?.state;
  const textIssue = textState === "lines" ? "Use one line or two non-empty lines."
    : textState === "invalid-glyph" ? "Use supported Latin letters, numbers or punctuation."
      : textState === "too-long" ? `Use at most ${demoTextLimit} characters.`
        : textState === "too-complex" ? "Use fewer combined marks on each letter." : undefined;
  const change = (next: Partial<SignatureEditor>) => onEditor({ ...editor, ...next });
  return <div className={styles.gemScene} data-signature-mode={protectedMark ? "protected" : placing ? "place" : editor.moving ? "edit" : "create"}>
    <h3 ref={heading} tabIndex={-1} className={styles.signatureHeading}>{samples[service].title}</h3>
    {protectedMark ? <section className={styles.intent} aria-label="Protected engraving details">
      <p>{signatureSides[protectedMark.side]} · Protected source</p>
      <p>MEMORA reviews the source and layout through the authorized personalization workflow.</p>
      {current?.layouts.some(({ mark, needsReview }) => mark.id === protectedMark.id && needsReview) && <p>This placement needs technical review.</p>}
      {current?.selected && <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={() => removeService(service)}>Remove service</button>}
    </section> : placing ? <>
      <p>{signatureSides[editor.side]} · {hasScale ? `${editor.width.toFixed(1)} ${widthUnit}` : "Visual width"}</p>
      <p className={styles.note}>Choose a spot on the selected surface. The outline follows the curve of the band.</p>
    </> : <>
      {service !== "TEXT" && <figure className={styles.signatureArtwork}>
        <SignatureArtwork service={service} />
        <figcaption>Sample preview</figcaption>
      </figure>}
      {service === "FINGERPRINT" && <p className={styles.note}>{current?.source ?? "In-store capture after deposit"}</p>}
      {service === "SOUNDWAVE" && !current?.protectedSource && <div className={styles.signaturePlan}>
        <span>{current?.source ?? "Recording plan pending"}</span>
        <button type="button" className={styles.link} onClick={onOpenRecording}>Recording timing</button>
      </div>}
      {service === "TEXT" && <>
        <label className={styles.gemField}>Your words
          <textarea rows={2} className={styles.signatureInput} value={editor.text} onChange={(event) => change({ text: event.target.value })}
            placeholder="A name, a date, a few words…" aria-label="Engraving text" aria-invalid={Boolean(textIssue)}
            aria-describedby="studio-signature-text-status" />
        </label>
        <div id="studio-signature-text-status" className={styles.signatureCounter}>
          <span className={textIssue ? styles.errorText : styles.note} role="status">{textIssue}</span>
          <span>{textResult?.count ?? 0} / {demoTextLimit} characters</span>
        </div>
        <fieldset className={styles.gemField}><legend>Lettering</legend><div className={styles.signatureSpecimens}>{(["serif", "sans"] as const).map((font) =>
          <button key={font} type="button" className={styles.signatureOption} aria-label={demoFonts[font]} aria-pressed={editor.font === font} onClick={() => change({ font })}>
            <span className={styles.signatureText} data-font={font} aria-hidden>Thương</span>
            <span>{demoFonts[font]} {editor.font === font && <Check size={14} aria-hidden />}</span>
          </button>)}</div>
          {textState === "valid" && <figure className={styles.signatureProof}>
            <figcaption>Full lettering preview</figcaption>
            <p data-font={editor.font} dir="auto">{editor.text}</p>
          </figure>}
        </fieldset>
      </>}
      {surfaceStatus === "ready" && <>
        <fieldset className={styles.gemField}><legend>Placement area</legend>
          {editor.moving && !areas.includes(editor.side) &&
            <p className={styles.note}>The saved {signatureSides[editor.side].toLowerCase()} needs review. Choose an available area, then move the engraving.</p>}
          <div className={styles.signatureAreas}>
            {areas.map((side) =>
              <button key={side} type="button" className={styles.signatureOption} aria-pressed={editor.side === side} onClick={() => change({ side })}>
                <span className={styles.signatureZone} data-zone={side} aria-hidden />{signatureSides[side]}
                {editor.side === side && <Check size={14} aria-hidden />}
              </button>)}
          </div>
        </fieldset>
        <label className={styles.gemField}><span className={styles.sizeCaption}><span>Engraving width</span>
          <output className="tabular-nums">{hasScale ? `${editor.width.toFixed(1)} ${widthUnit}` : `${(editor.width / .36).toFixed(1)}% visual`}</output></span>
          <input className={styles.stoneSlider} type="range" min={previewWidth.minimum} max={previewWidth.maximum} step={previewWidth.step} value={editor.width} aria-label="Engraving width"
            aria-valuetext={hasScale ? `${editor.width.toFixed(1)} ${widthUnit}` : `${(editor.width / .36).toFixed(1)} percent visual width`}
            onChange={(event) => change({ width: event.currentTarget.valueAsNumber })} />
        </label>
      </>}
      {surfaceStatus !== "ready" && <p className={styles.note} role="status">{surfaceStatus === "model" ? "Loading the ring model…"
        : surfaceStatus === "analyzing" ? "Checking available engraving areas…" : "This shape has no supported engraving preview area."}</p>}
      {surfaceStatus === "ready" && scale !== "verified" && <p className={styles.note}>Preview sizing. Your jeweler checks fit and compatibility.</p>}
      <div className={styles.quietActions}>
        {editor.moving && <button type="button" className={styles.link} disabled={!canPlace} onClick={onPlace}>Move engraving</button>}
        {editor.moving && areas.length > 0 && <button type="button" className={styles.link} onClick={() => onOpen(service)}>Add another engraving</button>}
        {surfaceStatus === "ready" && onSaveService &&
          <button type="button" className={styles.link} onClick={onSaveService}>Save service preference</button>}
      </div>
      {editor.moving ? <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={onRemoveMark}>Remove engraving</button>
        : null}
      {current?.selected && <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={() => removeService(service)}>Remove service</button>}
    </>}
    {confirmation}
  </div>;
}

function SignatureArtwork({ service }: { service: EngravingService }) {
  return <span className={styles.signatureThumb} data-service={service}>
    <Image src={samples[service].image} alt="" width={160} height={120} loading="eager" unoptimized />
    {service === "TEXT" && <span aria-hidden>Aa</span>}
  </span>;
}
