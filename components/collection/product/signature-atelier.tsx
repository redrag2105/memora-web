"use client";

import { useId, useLayoutEffect, useRef, useState, type Ref } from "react";
import { useStudioPanelScroll } from "@/components/shop/designer/editorial/use-studio-panel-scroll";
import { StudioActionButton, StudioActionRow } from "@/components/shop/designer/editorial/studio-action-row";
import { useStudioContentReveal } from "@/components/shop/designer/editorial/use-studio-content-reveal";
import interaction from "@/components/ui/atelier-interaction.module.css";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useEngravingPreview } from "@/components/collection/use-engraving-preview";
import {
  demoFrames, demoTextCount, demoTextLimit, engravingKind, inspectOriginalEngravingText, replaceDemoChoice, serviceNames,
  signatureDemoIssues, signatureDemoZones, validateDemoText, zoneNames, type DemoChoice,
} from "@/lib/catalog/signature-demo";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { SignatureSampleArtwork } from "./published-engraving-slot";
import { EngravingPlacementChoices, FingerprintPreferenceFields, SoundwaveEngravingFields, TextEngravingFields } from "./engraving-controls";
import { EngravingSelect } from "./engraving-select";
import type { ConfigurationCommit, PendingSurfaceEdit } from "@/components/shop/designer/editorial/studio-pending-edit";
import type { SignatureAtelierController } from "./use-signature-atelier";
import styles from "./signature-atelier.module.css";

function changedChoice(original: DemoChoice, draft: DemoChoice) {
  if (original.zone !== draft.zone) return true;
  if (original.service === "SOUNDWAVE" && draft.service === "SOUNDWAVE") return original.method !== draft.method || original.recording !== draft.recording;
  if (original.service === "FINGERPRINT" && draft.service === "FINGERPRINT")
    return original.fingerprintPreference?.hand !== draft.fingerprintPreference?.hand || original.fingerprintPreference?.finger !== draft.fingerprintPreference?.finger;
  return original.service === "TEXT" && draft.service === "TEXT" && (original.font !== draft.font || original.text !== draft.text);
}

function SignatureEditor({ atelier, session, bodyId, studio, studioBody, onPendingEdit, closeEditor }: {
  atelier: SignatureAtelierController; session: NonNullable<SignatureAtelierController["session"]>; bodyId: string;
  studio: boolean; studioBody?: Ref<HTMLDivElement>; onPendingEdit?: (edit?: PendingSurfaceEdit) => void; closeEditor: () => void;
}) {
  const { entry, id } = session;
  const { choice: original, demo } = entry;
  const [draft, setDraft] = useState(original);
  const [style, setStyle] = useState<string>();
  const [audioBusy, setAudioBusy] = useState(false);
  const { service } = draft;
  const kind = engravingKind(service);
  const sample = useEngravingPreview(atelier.active ? kind : undefined, style ?? entry.style);
  const state = sample.preview?.status;
  const reviewText = entry.textForReview && draft.service === "TEXT"
    ? inspectOriginalEngravingText(draft.text, draft.zone, draft.font) : undefined;
  const textState = reviewText?.state ?? (draft.service === "TEXT" ? validateDemoText(draft).state : undefined);
  const textError = textState === "too-long" ? `Use ${demoTextLimit} characters or fewer.`
    : textState === "invalid-glyph" ? "Use Latin letters, numbers and simple punctuation."
      : textState === "lines" ? "Use one or two nonempty lines."
      : textState === "too-complex" ? "Simplify the text before saving."
      : studio && draft.service === "TEXT" && !draft.text.trim() ? "Enter the text you want to preview." : "";
  const conflict = demo ? signatureDemoIssues(replaceDemoChoice(demo, draft))[service] : undefined;
  const dirty = changedChoice(original, draft) || (style !== undefined && style !== (entry.style ?? sample.defaultCode)) || audioBusy;
  const needsAudio = draft.service === "SOUNDWAVE" && draft.method === "now";
  const ready = !conflict && !audioBusy && (!needsAudio || Boolean(draft.recording))
    && (draft.service === "TEXT" ? textState === "valid" : draft.service === "SOUNDWAVE" || state === "ready");
  const { feedback } = atelier;
  const focus = kind ? `${id}:${draft.zone}` : undefined;
  useLayoutEffect(() => {
    feedback({ sessionId: id, dirty, preview: sample.preview, focus });
  }, [dirty, feedback, focus, id, sample.preview]);

  function chooseStyle(code: string) {
    setStyle(code);
    if (draft.service === "FINGERPRINT" && Object.hasOwn(demoFrames, code)) setDraft({ ...draft, frame: code as typeof draft.frame });
  }
  const preferenceOnly = draft.service === "FINGERPRINT" || draft.service === "SOUNDWAVE" && draft.method === "later";
  function apply(): ConfigurationCommit {
    if (!ready) return "rejected";
    entry.commit({ ...draft, prepared: true }, sample.code);
    onPendingEdit?.();
    return "committed";
  }

  function save() {
    if (apply() === "rejected") return;
    atelier.close();
    if (studio) toast.success(entry.textForReview ? "Text saved in this design"
      : preferenceOnly ? "Service preference saved" : "Engraving preview saved");
  }

  useLayoutEffect(() => {
    if (!onPendingEdit || !atelier.active) return;
    onPendingEdit(dirty ? { kind: "engraving", apply: ready ? apply : undefined,
      applyLabel: entry.textForReview ? "Save engraving text" : preferenceOnly ? "Save service preference" : "Apply preview",
      reason: ready ? undefined : conflict || textError || (audioBusy ? "Your audio preview is still being processed."
        : needsAudio && !draft.recording ? "Prepare an audio preview or choose to provide audio after the first deposit."
          : state === "loading" ? "Wait for the sample to load." : "The engraving sample is unavailable. Try again."),
      discard: () => { setDraft(original); setStyle(undefined); setAudioBusy(false); },
    } : undefined);
  });
  useLayoutEffect(() => () => onPendingEdit?.(), [onPendingEdit]);
  const styleOptions = draft.service !== "TEXT" ? sample.options?.map(({ code, name }) => ({
    value: code, name,
  })) : undefined;

  return <>
    <div ref={studioBody} className={studio ? `${styles.body} ${interaction.scrollArea}` : styles.body} id={bodyId}
      data-signature-editor={studio ? service : undefined} data-lenis-prevent>
      {demo && demo.choices.length > 1 ? <div role="group" aria-label="Selected engraving services" className={styles.services}>
        {demo.choices.map(({ service: item }) => <button key={item} type="button" aria-pressed={item === service}
          onClick={() => {
            if (item === service) return;
            const next = entry.getEntry?.(item);
            if (next) atelier.request({ type: "switch", entry: next });
          }}>{serviceNames[item]}</button>)}
      </div> : <h3 className={styles.serviceTitle}>{serviceNames[service]}</h3>}
      {service === "FINGERPRINT" && <p className={styles.note}>MEMORA captures your fingerprint in-store after the first deposit.</p>}
      {studio && !demo && <p className={styles.note}>{entry.textForReview
        ? "Save your text and font in this design. Ask your jeweler about available placements."
        : "Preview uses the published engraving area. MEMORA confirms the final placement."}</p>}
      {kind && styleOptions && sample.code && (studio
        ? <EngravingPlacementChoices label={service === "SOUNDWAVE" ? "Waveform style" : "Fingerprint style"} value={sample.code}
          showCheck={false} options={styleOptions.map(({ value, name }) => ({ value, label: name }))} onChange={chooseStyle} />
        : <EngravingSelect label={service === "SOUNDWAVE" ? "Waveform style" : "Fingerprint style"}
          value={sample.code} options={styleOptions} onChange={chooseStyle} />)}
      {draft.service === "FINGERPRINT" && <FingerprintPreferenceFields value={draft.fingerprintPreference}
        onChange={(fingerprintPreference) => setDraft({ ...draft, fingerprintPreference })} />}
      {draft.service !== "TEXT" && !needsAudio && sample.preview?.status === "ready" && <figure className={styles.samplePreview}>
        <SignatureSampleArtwork service={draft.service} sampleSvg={sample.preview.artwork.sampleSvg} className={styles.sampleMark} officialOnly />
        <figcaption className={styles.note}>Official sample · Preview only</figcaption>
      </figure>}
      {kind && state === "loading" && <p role="status" className={styles.note}>Loading official sample…</p>}
      {kind && state === "unavailable" && <p role="status" className={styles.note}>Sample artwork is unavailable.{" "}
        <button type="button" className={styles.retry} onClick={sample.retry}>Try again</button>
      </p>}
      {draft.service === "SOUNDWAVE" && <SoundwaveEngravingFields studio={studio} method={draft.method} recording={draft.recording}
        style={sample.code} onBusy={setAudioBusy}
        onMethod={(method) => { setAudioBusy(false); setDraft({ ...draft, method }); }}
        onRecording={(recording) => setDraft((current) => current.service === "SOUNDWAVE" ? { ...current, recording } : current)} />}
      {studio && needsAudio && draft.service === "SOUNDWAVE" && !draft.recording && !audioBusy &&
        <p role="status" className={styles.note}>Add audio for the waveform preview, or choose to record after the first deposit.</p>}
      {draft.service === "TEXT" && <TextEngravingFields multiline={entry.textForReview} value={draft.text} font={draft.font}
        count={reviewText?.count ?? demoTextCount(draft.text)}
        valid={textState === "valid"} issue={textError} onText={(text) => setDraft({ ...draft, text })}
        onFont={(font) => setDraft({ ...draft, font })} />}
      {demo && <EngravingPlacementChoices label="Sample placement" value={draft.zone} issue={conflict}
        compact={studio}
        options={signatureDemoZones(service).map((value) => ({ value, label: zoneNames[value] }))}
        onChange={(zone) => setDraft({ ...draft, zone })} />}
    </div>
    <footer className={styles.actions}>
      {atelier.intent ? <div className={styles.discard} role="status">
        <p>{atelier.intent.type === "purchase" ? "Keep or discard your preview changes before purchasing." : "Discard unsaved preview changes?"}</p>
        <div>
          <Button type="button" variant="customer-secondary" size="customer" onClick={atelier.discard}>Discard changes</Button>
          <Button type="button" variant="customer-primary" size="customer" disabled={atelier.intent.type === "purchase" && !ready}
            onClick={atelier.intent.type === "purchase" ? save : atelier.keepEditing}>
            {atelier.intent.type === "purchase" ? "Keep preview" : "Keep editing"}
          </Button>
        </div>
      </div> : studio ? <StudioActionRow className="w-full">
        <StudioActionButton intent="secondary" onClick={closeEditor}>Cancel</StudioActionButton>
        <StudioActionButton disabled={!ready} onClick={save}>{entry.textForReview ? "Save engraving text" : "Apply preview"}</StudioActionButton>
      </StudioActionRow> : <>
        <Button type="button" variant="customer-tertiary" size="customer" onClick={closeEditor}>Cancel</Button>
        <Button type="button" variant="customer-primary" size="customer" disabled={!ready} onClick={save}>
          {entry.textForReview ? "Save engraving text" : "Keep preview"}
        </Button>
      </>}
    </footer>
  </>;
}

export function SignatureAtelier({ atelier, studioScroll, onPendingEdit, onRequestClose }: {
  atelier: SignatureAtelierController;
  studioScroll?: { scope?: string; ring: string; revision?: string };
  onPendingEdit?: (edit?: PendingSurfaceEdit) => void; onRequestClose?: () => void;
}) {
  const titleId = useId();
  const bodyId = useId();
  const [expandedSession, setExpandedSession] = useState<number>();
  const [keyboardSession, setKeyboardSession] = useState<number>();
  const dock = useRef<HTMLElement>(null);
  const studioBody = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; moved: boolean }>(undefined);
  const positioned = useRef(false);
  const open = atelier.active;
  const { heading } = atelier;
  const sessionId = atelier.session?.id;
  const studio = Boolean(studioScroll);
  const view = JSON.stringify([studioScroll?.ring, studioScroll?.revision, atelier.session?.entry.choice.service]);
  useStudioPanelScroll(studioBody, studioScroll?.scope, view, studio && open);
  useStudioContentReveal(studioBody, view, studio && open);
  const expanded = sessionId !== undefined && expandedSession === sessionId;
  const keyboard = sessionId !== undefined && keyboardSession === sessionId;

  useLayoutEffect(() => {
    if (!open) {
      positioned.current = false;
      return;
    }
    document.body.dataset.signatureAtelier = "";
    const mobile = window.matchMedia("(max-width: 959px)");
    const viewport = window.visualViewport;
    const updateKeyboard = () => {
      const input = document.activeElement;
      const typing = input instanceof HTMLElement && dock.current?.contains(input) && input.matches('input[type="text"]');
      setKeyboardSession(typing && viewport && mobile.matches && viewport.height < window.innerHeight - 100 ? sessionId : undefined);
    };
    const frame = requestAnimationFrame(() => {
      if (!positioned.current && mobile.matches) {
        const scope = dock.current?.closest("[data-preset-product]") ?? document;
        const ring = scope.querySelector("[data-signature-ring]");
        const top = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 76;
        if (ring) window.scrollTo({ top: Math.max(0, window.scrollY + ring.getBoundingClientRect().top - top), behavior: "instant" });
      } else if (!positioned.current && !studio) {
        const bounds = dock.current?.getBoundingClientRect();
        if (bounds && (bounds.top < 72 || bounds.top > window.innerHeight * .6)) {
          dock.current?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth" });
        }
      }
      positioned.current = true;
      heading.current?.focus({ preventScroll: true });
    });
    viewport?.addEventListener("resize", updateKeyboard);
    document.addEventListener("focusin", updateKeyboard);
    document.addEventListener("focusout", updateKeyboard);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", updateKeyboard);
      document.removeEventListener("focusin", updateKeyboard);
      document.removeEventListener("focusout", updateKeyboard);
      delete document.body.dataset.signatureAtelier;
    };
  }, [heading, open, sessionId, studio]);

  function closeEditor() {
    if (onRequestClose) onRequestClose();
    else atelier.request({ type: "close" });
  }

  if (!atelier.session) return null;
  return <div className={styles.slot} data-exiting={atelier.leaving || undefined}>
    <section ref={dock} aria-labelledby={titleId} inert={!open} className={styles.drawer} data-state={open ? "open" : "closed"} data-studio-editor={studio || undefined}
      data-expanded={expanded || undefined} data-keyboard={keyboard || undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); closeEditor(); }
      }}>
      <header className={styles.header}>
        <button type="button" className={styles.mobileExpand} aria-controls={bodyId} aria-expanded={expanded}
          aria-label={expanded ? "Collapse engraving editor" : "Expand engraving editor"}
          onPointerDown={(event) => {
            if (event.pointerType === "mouse") return;
            drag.current = { y: event.clientY, moved: false };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={(event) => {
            if (!drag.current) return;
            const distance = event.clientY - drag.current.y;
            if (Math.abs(distance) > 32) {
              drag.current.moved = true;
              setExpandedSession(distance < 0 ? sessionId : undefined);
            }
          }}
          onPointerCancel={() => { drag.current = undefined; }}
          onClick={() => {
            if (!drag.current?.moved) setExpandedSession(expanded ? undefined : sessionId);
            drag.current = undefined;
          }}>
          {expanded ? <ChevronDown size={18} aria-hidden /> : <ChevronUp size={18} aria-hidden />}
        </button>
        <h2 ref={heading} tabIndex={-1} id={titleId}>The Signature Atelier</h2>
        <button type="button" className={styles.close} aria-label="Close engraving editor" onClick={closeEditor}>
          <X size={18} strokeWidth={1.6} aria-hidden />
        </button>
      </header>
      <SignatureEditor key={sessionId} atelier={atelier} session={atelier.session} bodyId={bodyId} studio={studio}
        onPendingEdit={onPendingEdit} closeEditor={closeEditor} studioBody={studio ? studioBody : undefined} />
    </section>
  </div>;
}
