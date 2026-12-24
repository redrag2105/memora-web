"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEngravingPreview } from "@/components/collection/use-engraving-preview";
import {
  demoFrames, demoTextCount, demoTextLimit, engravingKind, replaceDemoChoice, serviceNames,
  signatureDemoIssues, signatureDemoZones, validateDemoText, zoneNames, type DemoChoice,
} from "@/lib/catalog/signature-demo";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { SignatureSampleArtwork } from "./published-engraving-slot";
import { FingerprintPreferenceFields, SoundwaveEngravingFields, TextEngravingFields } from "./engraving-controls";
import { EngravingSelect } from "./engraving-select";
import type { SignatureAtelierController } from "./use-signature-atelier";
import styles from "./signature-atelier.module.css";

function Options<Value extends string>({ label, value, options, onChange, error }: {
  label: string; value: Value; options: readonly { value: Value; label: string; image: ReactNode }[];
  onChange: (value: Value) => void; error?: string;
}) {
  const id = useId();
  const errorId = error ? `${id}-issue` : undefined;
  return <fieldset className={styles.options} aria-describedby={errorId}>
    <legend>{label}</legend>
    <div className={styles.cards}>
      {options.map((option) => <label key={option.value} className={styles.card}>
        <input type="radio" name={id} checked={value === option.value} aria-invalid={Boolean(error) && value === option.value || undefined}
          onChange={() => onChange(option.value)} />
        <span className={styles.cardImage} aria-hidden>{option.image}</span>
        <span>{option.label}</span>
      </label>)}
    </div>
    {error && <p className={styles.error} id={errorId} role="status">{error}</p>}
  </fieldset>;
}

function changedChoice(original: DemoChoice, draft: DemoChoice) {
  if (original.zone !== draft.zone) return true;
  if (original.service === "SOUNDWAVE" && draft.service === "SOUNDWAVE") return original.method !== draft.method || original.recording !== draft.recording;
  if (original.service === "FINGERPRINT" && draft.service === "FINGERPRINT")
    return original.fingerprintPreference?.hand !== draft.fingerprintPreference?.hand || original.fingerprintPreference?.finger !== draft.fingerprintPreference?.finger;
  return original.service === "TEXT" && draft.service === "TEXT" && (original.font !== draft.font || original.text !== draft.text);
}

function SignatureEditor({ atelier, session, bodyId }: {
  atelier: SignatureAtelierController; session: NonNullable<SignatureAtelierController["session"]>; bodyId: string;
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
  const textState = draft.service === "TEXT" ? validateDemoText(draft).state : undefined;
  const textError = textState === "too-long" ? `Use ${demoTextLimit} characters or fewer.`
    : textState === "invalid-glyph" ? "Use Latin letters, numbers and simple punctuation." : "";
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
  function save() {
    if (!ready) return;
    entry.commit({ ...draft, prepared: true }, sample.code);
    atelier.close();
  }
  const styleOptions = draft.service !== "TEXT" ? sample.options?.map(({ code, name }) => ({
    value: code, name,
  })) : undefined;

  return <>
    <div className={styles.body} id={bodyId} data-lenis-prevent>
      {demo && demo.choices.length > 1 ? <div role="group" aria-label="Selected engraving services" className={styles.services}>
        {demo.choices.map(({ service: item }) => <button key={item} type="button" aria-pressed={item === service}
          onClick={() => {
            if (item === service) return;
            const next = entry.getEntry?.(item);
            if (next) atelier.request({ type: "switch", entry: next });
          }}>{serviceNames[item]}</button>)}
      </div> : <h3 className={styles.serviceTitle}>{serviceNames[service]}</h3>}
      {service === "FINGERPRINT" && <p className={styles.note}>MEMORA captures your fingerprint in-store after the first deposit.</p>}
      {kind && styleOptions && sample.code && <EngravingSelect label={service === "SOUNDWAVE" ? "Waveform style" : "Fingerprint style"}
        value={sample.code} options={styleOptions} onChange={chooseStyle} />}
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
      {draft.service === "SOUNDWAVE" && <SoundwaveEngravingFields method={draft.method} recording={draft.recording}
        style={sample.code} onBusy={setAudioBusy}
        onMethod={(method) => { setAudioBusy(false); setDraft({ ...draft, method }); }}
        onRecording={(recording) => setDraft((current) => current.service === "SOUNDWAVE" ? { ...current, recording } : current)} />}
      {draft.service === "TEXT" && <TextEngravingFields value={draft.text} font={draft.font} count={demoTextCount(draft.text)}
        valid={textState === "valid"} issue={textError} onText={(text) => setDraft({ ...draft, text })}
        onFont={(font) => setDraft({ ...draft, font })} />}
      {demo && <Options label="Preview placement" value={draft.zone} error={conflict}
        options={signatureDemoZones(service).map((value) => ({ value, label: zoneNames[value], image: <i className={styles.zone} data-zone={value} /> }))}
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
      </div> : <>
        <Button type="button" variant="customer-tertiary" size="customer" onClick={() => atelier.request({ type: "close" })}>Cancel</Button>
        <Button type="button" variant="customer-primary" size="customer" disabled={!ready} onClick={save}>Keep preview</Button>
      </>}
    </footer>
  </>;
}

export function SignatureAtelier({ atelier }: { atelier: SignatureAtelierController }) {
  const titleId = useId();
  const bodyId = useId();
  const [expandedSession, setExpandedSession] = useState<number>();
  const [keyboardSession, setKeyboardSession] = useState<number>();
  const dock = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; moved: boolean }>(undefined);
  const positioned = useRef(false);
  const open = atelier.active;
  const { heading } = atelier;
  const sessionId = atelier.session?.id;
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
      } else if (!positioned.current) {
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
  }, [heading, open, sessionId]);

  if (!atelier.session) return null;
  return <div className={styles.slot} data-exiting={atelier.leaving || undefined}>
    <section ref={dock} aria-labelledby={titleId} inert={!open} className={styles.drawer} data-state={open ? "open" : "closed"}
      data-expanded={expanded || undefined} data-keyboard={keyboard || undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); atelier.request({ type: "close" }); }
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
        <button type="button" className={styles.close} aria-label="Close engraving editor" onClick={() => atelier.request({ type: "close" })}>
          <X size={18} strokeWidth={1.6} aria-hidden />
        </button>
      </header>
      <SignatureEditor key={sessionId} atelier={atelier} session={atelier.session} bodyId={bodyId} />
    </section>
  </div>;
}
