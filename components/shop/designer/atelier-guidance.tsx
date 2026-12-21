"use client";

import { useState } from "react";
import { ArrowRight, Check, Diamond, Fingerprint, Heart, Moon, Ruler, Shapes, Sparkles, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { atelierQuestions, preferenceKeys, preferenceNote, type readAtelierGuidance } from "@/lib/catalog/atelier-guidance";
import type { AtelierCreativeState, AtelierPreference, AtelierPreferenceKey } from "@/lib/catalog/atelier-creative-state";
import styles from "./ivory-atelier.module.css";

const steps = ["Idea", "Direction", "Details", "Brief"] as const;
const symbols = { motif: Shapes, style: Sparkles, material: Diamond, stone: Diamond, size: Ruler,
  engraving: Fingerprint, memory: Heart, finish: Sparkles };
const discoverySymbols = [Moon, Sparkles, Heart, Sprout, Shapes];

export function folioPreferences(creative: AtelierCreativeState, legacy: Partial<Record<AtelierPreferenceKey, string>> = {}, includeOpen = false) {
  return preferenceKeys.flatMap((key) => {
    const preference = creative.preferences?.[key];
    const note = includeOpen ? preferenceNote(creative, key) : undefined;
    const value = preference ? preference.status === "confirmed" ? preference.value : "Undecided" : legacy[key] || note;
    if (!value && !includeOpen) return [];
    return [{ key, label: atelierQuestions[key].label, value: value || "Open decision",
      source: preference?.status === "confirmed" || legacy[key] && !preference ? "Customer preference"
        : note && !preference ? "Mentioned in your notes" : "Awaiting your direction",
      revision: preference?.status === "confirmed" ? preference.value : undefined }];
  });
}

export function AtelierProgress({ step }: { step: typeof steps[number] }) {
  const current = steps.indexOf(step);
  return <ol className={styles.progress} aria-label="Brief progress">{steps.map((name, index) =>
    <li key={name} aria-current={name === step ? "step" : undefined} data-complete={index < current || undefined}>{name}</li>)}</ol>;
}

export function GuidedQuestion({ questionKey, demo, answer, onDraft, onAnswer, exploration, conflict, prompt, guidanceLabel, choices, onOther }: {
  questionKey: AtelierPreferenceKey;
  demo: boolean;
  answer: string;
  onDraft: (key: AtelierPreferenceKey, text: string) => void;
  onAnswer: (key: AtelierPreferenceKey, answer: AtelierPreference) => void;
  exploration?: boolean;
  conflict?: boolean;
  prompt?: string;
  guidanceLabel?: string;
  choices?: readonly string[];
  onOther?: () => void;
}) {
  const question = atelierQuestions[questionKey];
  const Icon = symbols[questionKey];
  const [other, setOther] = useState(Boolean(answer));
  const options = choices ?? (exploration ? ["Quiet elegance", "Bold expression", "Personal symbolism", "Natural forms", "Minimal geometry"] : question.options);
  return <section className={styles.guided} aria-label={question.label}>
    <p className={styles.eyebrow}>{guidanceLabel ?? (demo ? "Guided demo" : "Brief guide")}</p>
    <h3 data-atelier-editorial>{conflict ? "Which metal should guide this preview?" : prompt ?? (exploration ? "What feels most like you?" : question.ask)}</h3>
    {conflict && <p>Your notes mention more than one metal. Choose a direction or leave it open.</p>}
    <div className={styles.directions}>
      {options.map((value, index) => {
        const Symbol = exploration ? discoverySymbols[index] : Icon;
        return <button type="button" key={value} onClick={() => onAnswer(questionKey, { status: "confirmed", value })}>
          <span className={styles.directionIcon} data-tone={index % 3}><Symbol size={20} strokeWidth={1.45} aria-hidden /></span>
          <span>{value}</span>
        </button>;
      })}
    </div>
    <div className={styles.guideActions}>
      <button type="button" className={styles.textAction} aria-controls={onOther ? "atelier-prompt" : undefined}
        aria-expanded={onOther ? undefined : other} onClick={onOther ?? (() => setOther(!other))}>Other</button>
      <button type="button" className={styles.textAction} onClick={() => onAnswer(questionKey, { status: "undecided" })}>I’m undecided</button>
    </div>
    {!onOther && other && <form className={styles.otherAnswer} onSubmit={(event) => {
      event.preventDefault();
      const value = answer.trim();
      if (value) onAnswer(questionKey, { status: "confirmed", value });
    }}>
      <label>Describe your preference<input autoComplete="off" maxLength={180} value={answer} onChange={(event) => onDraft(questionKey, event.target.value)} /></label>
      <Button type="submit" size="customer" variant="sculptural-studio" disabled={!answer.trim()}>Confirm <Check size={15} aria-hidden /></Button>
    </form>}
  </section>;
}

export function AtelierNextStep({ guidance, demo, drafts, onDraft, onAnswer, onRetain, onNewDesign }: {
  guidance: ReturnType<typeof readAtelierGuidance>;
  demo: boolean;
  drafts?: AtelierCreativeState["preferenceDrafts"];
  onDraft: (key: AtelierPreferenceKey, text: string) => void;
  onAnswer: (key: AtelierPreferenceKey, answer: AtelierPreference) => void;
  onRetain: () => void;
  onNewDesign?: () => void;
}) {
  if (guidance.step === "Idea") return null;
  if (guidance.breaksPreset) return <section className={styles.guided} aria-label="Choose a design direction">
    <h3 data-atelier-editorial>Keep the preset or start a new form?</h3>
    <p>Choose the direction for this request. Your existing preset and notes stay together.</p>
    <blockquote className="border-l-2 border-(--luminous-solid-gold) pl-3 text-sm wrap-anywhere">{guidance.outsidePreset[0]?.text}</blockquote>
    <div className={styles.guideActions}>
      <Button type="button" size="customer" variant="customer-secondary" onClick={onRetain}>Keep refining this preset</Button>
      {onNewDesign && <Button type="button" size="customer" variant="sculptural-studio" onClick={onNewDesign}>Start an original design <ArrowRight size={15} aria-hidden /></Button>}
    </div>
  </section>;
  if (guidance.question) return <GuidedQuestion key={guidance.question} questionKey={guidance.question} onAnswer={onAnswer} demo={demo}
    answer={drafts?.[guidance.question] ?? ""} onDraft={onDraft} />;
  return null;
}
