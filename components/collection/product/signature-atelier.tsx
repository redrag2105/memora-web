"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEngravingPreview } from "@/components/collection/use-engraving-preview";
import {
  demoFonts, demoFrames, demoTextCount, demoTextLimit, engravingKind, replaceDemoChoice, serviceNames,
  signatureDemoIssues, signatureDemoZones, validateDemoText, zoneNames, type DemoChoice,
} from "@/lib/catalog/signature-demo";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { SignatureSampleArtwork } from "./published-engraving-slot";
import { DemoWaveform, SignatureDemoAudio } from "./signature-demo-audio";
import type { SignatureAtelierController } from "./use-signature-atelier";
import styles from "./signature-atelier.module.css";

function Options<Value extends string>({ label, value, options, onChange, errorId }: {
  label: string; value: Value; options: readonly { value: Value; label: string; image: ReactNode }[];
  onChange: (value: Value) => void; errorId?: string;
}) {
  const id = useId();
  return <fieldset className={styles.options} aria-describedby={errorId}>
    <legend>{label}</legend>
    <div className={styles.cards}>
      {options.map((option) => <label key={option.value} className={styles.card}>
        <input type="radio" name={id} checked={value === option.value} onChange={() => onChange(option.value)} />
        <span className={styles.cardImage} aria-hidden>{option.image}</span>
        <span>{option.label}</span>
        <Check className={styles.check} size={15} strokeWidth={2} aria-hidden />
      </label>)}
    </div>
  </fieldset>;
}

function changedChoice(original: DemoChoice, draft: DemoChoice) {
  if (original.zone !== draft.zone) return true;
  if (original.service === "SOUNDWAVE" && draft.service === "SOUNDWAVE") return original.method !== draft.method || original.recording !== draft.recording;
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
  const fieldId = useId();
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
    && (kind ? state === "ready" : textState === "valid");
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
    value: code, label: name,
    image: <SignatureSampleArtwork service={draft.service} code={code} className={styles.sampleMark} officialOnly />,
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
      {kind && styleOptions && sample.code && <Options label={service === "SOUNDWAVE" ? "Waveform style" : "Fingerprint style"}
        value={sample.code} options={styleOptions} onChange={chooseStyle} />}
      {kind && state === "loading" && <p role="status" className={styles.note}>Loading official sample…</p>}
      {kind && state === "unavailable" && <p role="status" className={styles.note}>Sample artwork is unavailable.{" "}
        <button type="button" className={styles.retry} onClick={sample.retry}>Try again</button>
      </p>}
      {draft.service === "SOUNDWAVE" && (demo ? <fieldset className={styles.timing}>
        <legend>Recording</legend>
        {(["now", "later"] as const).map((method) => <label key={method}>
          <input type="radio" name={fieldId} checked={draft.method === method}
            onChange={() => { setAudioBusy(false); setDraft({ ...draft, method, recording: undefined }); }} />
          {method === "now" ? "Add audio now" : "Provide audio after deposit"}
        </label>)}
      </fieldset> : <p className={styles.note}>Add your recording in Audio Studio after the first deposit.</p>)}
      {demo && draft.service === "SOUNDWAVE" && needsAudio && <>
        <SignatureDemoAudio recording={draft.recording} onBusy={setAudioBusy}
          onRecording={(recording) => setDraft((current) => current.service === "SOUNDWAVE" ? { ...current, recording } : current)} />
        {draft.recording && <div className={styles.proof}><DemoWaveform envelope={draft.recording.envelope} />
          <span>Local recording preview</span></div>}
      </>}
      {draft.service === "TEXT" && <>
        <div className={styles.textField}>
          <label htmlFor={fieldId}>Your engraving</label>
          <input id={fieldId} type="text" autoComplete="off" spellCheck={false} maxLength={144} value={draft.text}
            aria-invalid={Boolean(textError)} aria-describedby={`${fieldId}-count${textError ? ` ${fieldId}-error` : ""}`}
            onChange={(event) => setDraft({ ...draft, text: event.target.value })} />
          <span id={`${fieldId}-count`}>{demoTextCount(draft.text)} / {demoTextLimit}</span>
          {textError && <p id={`${fieldId}-error`} role="status" className={styles.error}>{textError}</p>}
        </div>
        <Options label="Typography" value={draft.font} onChange={(font) => setDraft({ ...draft, font })}
          options={Object.entries(demoFonts).map(([value, label]) => ({ value: value as typeof draft.font, label,
            image: <span data-font={value} className={styles.fontSample}>Aa</span>,
          }))} />
      </>}
      {demo && <Options label="Placement · Demo" value={draft.zone} errorId={conflict ? `${fieldId}-zone` : undefined}
        options={signatureDemoZones(service).map((value) => ({ value, label: zoneNames[value], image: <i className={styles.zone} data-zone={value} /> }))}
        onChange={(zone) => setDraft({ ...draft, zone })} />}
      {conflict && <p className={styles.error} id={`${fieldId}-zone`} role="status">{conflict}</p>}
      {draft.service === "TEXT" && <div className={styles.proof}>
        <i className={styles.zone} data-zone={draft.zone} aria-hidden />
        <strong data-font={draft.font}>{draft.text || "Your engraving"}</strong>
        <span>Demo proof · {zoneNames[draft.zone]}</span>
      </div>}
      {kind && state === "ready" && <p className={styles.note}>Official sample shown in 3D where placement is verified. The sample style stays in this device preview. Final artwork is confirmed separately.</p>}
    </div>
    <footer className={styles.actions}>
      {atelier.intent ? <div className={styles.discard} role="status">
        <p>{atelier.intent.type === "purchase" ? "Save or discard your engraving changes before purchasing." : "Discard unsaved engraving changes?"}</p>
        <div>
          <Button type="button" variant="customer-secondary" size="customer" onClick={atelier.discard}>Discard changes</Button>
          <Button type="button" variant="customer-primary" size="customer" disabled={atelier.intent.type === "purchase" && !ready}
            onClick={atelier.intent.type === "purchase" ? save : atelier.keepEditing}>
            {atelier.intent.type === "purchase" ? "Save engraving" : "Keep editing"}
          </Button>
        </div>
      </div> : <>
        <Button type="button" variant="customer-tertiary" size="customer" onClick={() => atelier.request({ type: "close" })}>Cancel</Button>
        <Button type="button" variant="customer-primary" size="customer" disabled={!ready} onClick={save}>Save engraving</Button>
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
  const open = atelier.active;
  const { heading } = atelier;
  const sessionId = atelier.session?.id;
  const expanded = sessionId !== undefined && expandedSession === sessionId;
  const keyboard = sessionId !== undefined && keyboardSession === sessionId;

  useLayoutEffect(() => {
    if (!open) return;
    document.body.dataset.signatureAtelier = "";
    const mobile = window.matchMedia("(max-width: 959px)");
    const viewport = window.visualViewport;
    const updateKeyboard = () => {
      const input = document.activeElement;
      const typing = input instanceof HTMLElement && dock.current?.contains(input) && input.matches('input[type="text"]');
      setKeyboardSession(typing && viewport && mobile.matches && viewport.height < window.innerHeight - 100 ? sessionId : undefined);
    };
    const frame = requestAnimationFrame(() => {
      if (mobile.matches) {
        const ring = document.querySelector("[data-signature-ring]");
        if (ring) window.scrollTo({ top: Math.max(0, window.scrollY + ring.getBoundingClientRect().top - 76), behavior: "instant" });
      } else {
        const bounds = dock.current?.getBoundingClientRect();
        if (bounds && (bounds.top < 72 || bounds.top > window.innerHeight * .6)) {
          dock.current?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth" });
        }
      }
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

  useLayoutEffect(() => {
    if (open) heading.current?.focus({ preventScroll: true });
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
