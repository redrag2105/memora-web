"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { Slider } from "@/components/ui/slider";
import { DemoWaveform, type PreviewRecording } from "@/components/collection/product/signature-demo-audio";
import { EngravingPlacementChoices, EngravingSelection, FingerprintPreferenceFields, SoundwaveEngravingFields, TextEngravingFields, type EngravingOption } from "@/components/collection/product/engraving-controls";
import { SignatureSampleArtwork } from "@/components/collection/product/published-engraving-slot";
import type { StudioEngravingStyle } from "@/lib/catalog/studio-engraving";
import { localWaveformArtwork, soundwavePreviewStyle } from "@/lib/soundwave-audio";
import { demoFonts, demoTextLimit, inspectOriginalEngravingText, serviceNames } from "@/lib/catalog/signature-demo";
import { signatureSides, type OriginalPersonalization } from "@/lib/catalog/original-personalization";
import type { EngravingService } from "@/lib/catalog/mf01-configuration";
import type { EngravingTool } from "@/lib/design-geometry/engraving-operations";
import type { ConfigurationCommit } from "./editorial/studio-pending-edit";
import { measureEngravingArtwork } from "@/lib/design-geometry/engraving-artwork";
import type { SurfaceEngraving } from "@/lib/design-geometry/surface-placements";
import styles from "./ivory-creation.module.css";

const samples = {
  FINGERPRINT: { image: "/showcase/atelier/mark-fingerprint.webp", note: "In-store capture after deposit" },
  SOUNDWAVE: { image: "/showcase/atelier/mark-soundwave.webp", note: "Sample waveform · Record after the first deposit" },
  TEXT: { image: "/showcase/atelier/mark-blank.webp", note: "A name, date or message" },
} as const;

const previewWidth = { version: "atelier-samples-v1", minimum: 1, maximum: 5, step: .1 } as const;
export type SignatureEditor = { service: EngravingService; side: SurfaceEngraving["side"]; width: number;
  font: keyof typeof demoFonts; text: string; layout: string; moving?: string; style?: string;
  timing?: "now" | "later"; fingerprintPreference?: SurfaceEngraving["fingerprintPreference"] };
const visualWidthPerStep = .02;

export function newSignatureEditor(service: EngravingService, outsideOnly: boolean, mark?: SurfaceEngraving, text = ""): SignatureEditor {
  return { service, side: mark?.side ?? (service === "TEXT" && !outsideOnly ? "inner" : "outer"),
    width: mark?.requestedWidthMm ?? (mark?.dimensions.unit === "normalized" ? mark.dimensions.width / visualWidthPerStep : 2.5),
    font: mark?.fontId === "sans" ? "sans" : "serif", text, layout: crypto.randomUUID(), moving: mark?.id,
    style: mark?.styleId, fingerprintPreference: mark?.fingerprintPreference,
    timing: service === "SOUNDWAVE" ? mark?.artwork.ref === localWaveformArtwork ? "now" : "later" : undefined };
}

function signatureTextResult(editor: SignatureEditor) {
  return inspectOriginalEngravingText(editor.text, editor.side === "inner" ? "inside" : "shoulder", editor.font);
}

export function signatureEditKey(editor?: SignatureEditor) {
  if (!editor) return;
  return JSON.stringify({ ...editor, layout: undefined, moving: undefined,
    text: editor.text.normalize("NFC").replace(/\r\n?/g, "\n") });
}

export function signatureSpecification(editor: SignatureEditor, mmPerModelUnit: number | undefined, style: string | undefined,
  hasRecording: boolean): EngravingTool["engraving"] | undefined {
  const isText = editor.service === "TEXT";
  if (isText && signatureTextResult(editor).state !== "valid") return;
  const width = mmPerModelUnit ? editor.width / mmPerModelUnit : editor.width * visualWidthPerStep;
  const textArt = isText ? measureEngravingArtwork(editor.text, editor.font) : undefined;
  if (isText && !textArt) return;
  const aspect = textArt ? textArt.canvas.height / textArt.canvas.width : editor.service === "FINGERPRINT" ? 1 : 72 / 320;
  const localAudio = editor.service === "SOUNDWAVE" && editor.timing === "now";
  if (localAudio && !hasRecording) return;
  return { service: editor.service, side: editor.side, zoneId: editor.side, layoutRevision: editor.layout,
    fontId: isText ? editor.font : undefined,
    styleId: isText ? undefined : style,
    fingerprintPreference: editor.fingerprintPreference,
    artwork: { kind: "sample", ref: localAudio ? localWaveformArtwork : editor.service.toLowerCase(), version: previewWidth.version },
    requestedWidthMm: mmPerModelUnit ? editor.width : undefined,
    dimensions: { unit: "normalized", width, length: width * aspect, depth: .009 } };
}

export function OriginalSignatureAtelier({ presentation, editor, protectedMark, legacyWaveform, placing, areas, scale, surfaceStatus, placementIssue,
  managing, setManaging, recording, onRecording, onAudioBusy, catalog, textFor, onOpen, onNone, onSelect, onEditor, onRemoveMark, onRemoveService, onSaveAudioTiming }: {
  presentation: OriginalPersonalization;
  editor?: SignatureEditor; protectedMark?: SurfaceEngraving; legacyWaveform?: boolean; placing: boolean; areas: readonly SurfaceEngraving["side"][];
  scale: "verified" | "estimated" | "unavailable"; surfaceStatus: "model" | "analyzing" | "unsupported" | "ready";
  placementIssue?: string;
  managing?: EngravingService; setManaging: (service?: EngravingService) => void;
  recording?: PreviewRecording; onRecording: (recording?: PreviewRecording) => void; onAudioBusy: (busy: boolean) => void;
  catalog: { options?: StudioEngravingStyle[]; code?: string; retry: () => void; status?: "ready" | "loading" | "unavailable"; svg?: string };
  textFor: (layout: string) => string | undefined;
  onOpen: (service: EngravingService, mark?: SurfaceEngraving) => void; onNone: () => ConfigurationCommit;
  onSelect: (service: EngravingService) => void;
  onEditor: (next: SignatureEditor) => void;
  onRemoveMark: () => void; onRemoveService: (service: EngravingService) => ConfigurationCommit;
  onSaveAudioTiming?: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [removal, setRemoval] = useState<EngravingService | "all">();
  const removalOpener = useRef<HTMLElement>(null);
  const servicesGroup = useRef<HTMLDivElement>(null);
  const management = useRef<HTMLElement>(null);
  const revealManagement = useRef(false);
  const editorLayout = editor?.layout;
  useLayoutEffect(() => {
    if (editorLayout) heading.current?.focus({ preventScroll: true });
  }, [editorLayout]);

  const { selected } = presentation;
  const managed = presentation.services.find(({ service }) => service === managing && selected?.includes(service));
  const managedService = managed?.service;
  useLayoutEffect(() => {
    if (!managedService || editorLayout || !revealManagement.current) return;
    revealManagement.current = false;
    const frame = requestAnimationFrame(() => management.current?.scrollIntoView({ block: "nearest", behavior: "instant" }));
    return () => cancelAnimationFrame(frame);
  }, [editorLayout, managedService]);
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
    if (layouts.length > 0) confirmRemoval(service);
    else onRemoveService(service);
  }

  const confirmation = <StandardConfirmation atelierMotion open={Boolean(removal)} onOpenChange={(open) => { if (!open) setRemoval(undefined); }}
    title={removing ? `Remove ${removing.name}?` : "Continue without engraving?"}
    description={removing
      ? `This removes the service and its ${removing.layouts.length} active ${removing.layouts.length === 1 ? "layout" : "layouts"} from this design. Protected source records stay available. You can restore the selection with Undo.`
      : "This clears engraving services and their active layouts from this design. Protected source records stay available. You can restore the selection with Undo."}
    destructive cancelLabel="Keep engravings" confirmLabel={removing ? "Remove service and layouts" : "Use no engraving"}
    failureMessage="The change couldn’t be applied. Your service selections and layouts are still available."
    onCloseAutoFocus={(event) => {
      event.preventDefault();
      const target = removalOpener.current;
      (target?.isConnected ? target : servicesGroup.current)?.focus({ preventScroll: true });
    }}
    onConfirm={() => {
      if (!removal) return false;
      return (removal === "all" ? onNone() : onRemoveService(removal)) !== "rejected";
    }} />;

  if (!editor) return <div className={styles.gemScene} data-signature-mode={managed ? "manage" : "select"}>
    <div ref={servicesGroup} tabIndex={-1}>
      <EngravingSelection studioList options={[
        { service: "NONE", selected: selected?.length === 0, description: "Keep the band unengraved" },
        ...presentation.services.map<EngravingOption>(({ service, layouts, selected: chosen, protectedSource, layout, source, needsReview }) => ({
            service, selected: chosen,
            description: !chosen ? samples[service].note : [
              needsReview ? "Layout needs review" : layouts.length ? layout : "Setup needed", source,
            ].filter(Boolean).join(" · "),
            invalid: chosen && needsReview,
            action: chosen ? {
              label: layouts.length > 1 ? "Manage" : protectedSource ? "Details" : layouts.length ? "Edit" : "Set up",
              expanded: layouts.length > 1 ? managing === service : undefined,
              run: () => {
                if (layouts.length < 2) onOpen(service, layouts[0]?.mark);
                else if (managing === service) setManaging(undefined);
                else {
                  revealManagement.current = true;
                  setManaging(service);
                }
              },
            } : undefined,
        })),
      ]} onSelect={(service, chosen) => {
          if (service === "NONE") {
            if (!chosen) return;
            if (presentation.services.some(({ layouts }) => layouts.length)) confirmRemoval("all");
            else onNone();
            return;
          }
          if (chosen) onSelect(service);
          else removeService(service);
        }} />
    </div>
    {managed && managed.layouts.length > 1 &&
      <section ref={management} aria-label={`${managed.name} layouts`} className={styles.gemScene}>
      <h3>{managed.name} layouts</h3>
      <ul className="grid gap-1">{managed.layouts.map(({ mark, protected: locked, needsReview }) => <li key={mark.id}>
        <button type="button" className={styles.signatureMark} data-signature-mark={mark.id} onClick={() => onOpen(mark.service, mark)}>
          <span>{signatureSides[mark.side]}<small>
            {mark.service === "TEXT" && mark.artwork.kind === "sample" && textFor(mark.layoutRevision) && <>“{textFor(mark.layoutRevision)}” · </>}
            {mark.artwork.kind === "source-preview" ? "Protected source" : mark.artwork.ref === localWaveformArtwork ? "Local waveform layout" : "Preview layout"}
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
  return <div className={styles.gemScene} data-signature-editor={service} data-signature-mode={protectedMark ? "protected" : placing ? "place" : editor.moving ? "edit" : "create"}>
    <h3 ref={heading} tabIndex={-1} className={styles.signatureHeading}>{serviceNames[service]}</h3>
    {protectedMark ? <section className={styles.intent} aria-label="Protected engraving details">
      <p>{signatureSides[protectedMark.side]} · Protected source</p>
      <p>MEMORA reviews the source and layout through the authorized personalization workflow.</p>
      {current?.layouts.some(({ mark, needsReview }) => mark.id === protectedMark.id && needsReview) && <p>This placement needs technical review.</p>}
      {current?.selected && <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={() => removeService(service)}>Remove service</button>}
    </section> : <>
      {service !== "TEXT" && (service !== "SOUNDWAVE" || placing || editor.timing !== "now") && <figure className={styles.signatureArtwork}>
        <div className={styles.signatureArtSlot}>
          {service === "SOUNDWAVE" && editor.timing === "now" && recording
            ? <DemoWaveform envelope={recording.envelope} style={soundwavePreviewStyle(catalog.code ?? editor.style)} />
            : catalog.svg ? <SignatureSampleArtwork key={catalog.code} service={service} sampleSvg={catalog.svg} officialOnly className={styles.signatureArtReveal} />
              : editor.timing !== "now" && !catalog.code && <SignatureArtwork service={service} />}
        </div>
        <figcaption>{service === "SOUNDWAVE" && editor.timing === "now"
          ? recording ? placing ? "Waveform preview · Awaiting layout confirmation" : "Waveform from your audio · Temporary preview"
            : "Add audio to preview your waveform"
          : catalog.code && !catalog.svg ? catalog.status === "unavailable" ? "Sample artwork unavailable" : "Loading sample artwork"
            : "Sample artwork · Layout preview"}</figcaption>
      </figure>}
      {!placing && service !== "TEXT" && <>
        {catalog.options && catalog.code && <EngravingPlacementChoices label={service === "SOUNDWAVE" ? "Waveform style" : "Fingerprint style"}
          value={catalog.code} showCheck={false} options={catalog.options.map(({ code, name }) => ({ value: code, label: name }))}
          onChange={(style) => change({ style })} />}
        {catalog.status === "unavailable" && <p className={styles.note}>The official sample is unavailable.{" "}
          <button type="button" className={styles.link} onClick={catalog.retry}>Retry styles</button></p>}
      </>}
      {service === "FINGERPRINT" && <p className={styles.note}>Real fingerprints are captured at a MEMORA store after your first deposit is confirmed.</p>}
      {!placing && service === "FINGERPRINT" && <FingerprintPreferenceFields value={editor.fingerprintPreference}
        onChange={(fingerprintPreference) => change({ fingerprintPreference })} />}
      {!placing && service === "SOUNDWAVE" && <SoundwaveEngravingFields studio
        method={editor.timing ?? "later"} recording={recording} style={catalog.code ?? editor.style}
        onMethod={(timing) => { onAudioBusy(false); change({ timing }); }} onRecording={onRecording} onBusy={onAudioBusy} />}
      {!placing && legacyWaveform && <p className={styles.note}>
        To keep the position, use the sample and confirm it on the ring. You can also remove this preview layout and keep SoundWave for recording after deposit.
      </p>}
      {!placing && onSaveAudioTiming && <button type="button" className={`${styles.link} justify-self-start`}
        onClick={onSaveAudioTiming}>Save audio timing</button>}
      {!placing && service === "TEXT" && <TextEngravingFields multiline value={editor.text} font={editor.font}
        count={textResult?.count ?? 0} issue={textIssue} valid={textState === "valid"}
        onText={(text) => change({ text })} onFont={(font) => change({ font })} />}
      {surfaceStatus === "ready" && <>
        <EngravingPlacementChoices label="Placement area" value={editor.side} showCheck={false}
          issue={placementIssue ?? (editor.moving && !areas.includes(editor.side)
            ? `The saved ${signatureSides[editor.side].toLowerCase()} needs review. Choose an available area, then move the engraving.` : undefined)}
          options={areas.map((side) => ({ value: side, label: signatureSides[side] }))}
          onChange={(side) => change({ side })} />
        <details className={styles.placementSettings} open={placing || undefined}>
          <summary>Engraving width · {hasScale ? `${editor.width.toFixed(1)} ${widthUnit}` : `${(editor.width * visualWidthPerStep * 100).toFixed(1)}% visual`}</summary>
          <Slider appearance="atelier" min={previewWidth.minimum} max={previewWidth.maximum} step={previewWidth.step}
            value={[editor.width]} thumbLabel="Engraving width"
            thumbValueText={hasScale ? `${editor.width.toFixed(1)} ${widthUnit}` : `${(editor.width * visualWidthPerStep * 100).toFixed(1)} percent visual width`}
            onValueChange={([width]) => change({ width })} />
        </details>
      </>}
      {surfaceStatus !== "ready" && <p className={styles.note} role="status">{surfaceStatus === "model" ? "Loading the ring model…"
        : surfaceStatus === "analyzing" ? "Checking available engraving areas…" : "This shape has no supported engraving preview area."}</p>}
      {surfaceStatus === "ready" && scale !== "verified" && <p className={styles.note}>Preview sizing. Your jeweler checks fit and compatibility.</p>}
      {!placing && editor.moving && <div className={styles.quietActions}>
        {areas.length > 0 && <button type="button" className={styles.link} onClick={() => onOpen(service)}>Add another engraving</button>}
        <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={onRemoveMark}>{legacyWaveform ? "Remove layout and defer audio" : "Remove engraving"}</button>
      </div>}
      {!placing && current?.selected && <button type="button" className={`${styles.link} ${styles.destructiveLink}`} onClick={() => removeService(service)}>Remove service</button>}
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
