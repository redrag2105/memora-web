"use client";

import { createContext, useLayoutEffect, useRef, type ReactNode } from "react";
import { Check } from "lucide-react";
import type { AtelierCreativeState } from "@/lib/catalog/atelier-creative-state";
import { localShapeGuide } from "@/lib/catalog/shape-guide";
import { studioDialogueMotion } from "@/lib/motion";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { AtelierAttachmentPreview, AtelierInspirationPreview } from "./atelier-attachments";
import styles from "./studio-shape-dialogue.module.css";

type Guide = ReturnType<typeof localShapeGuide.guide>;
type Question = {
  id: NonNullable<Guide["question"]>;
  kind: "motif" | "direction";
  label: string;
  text: string;
  hint: string;
  options: readonly { id: string; value: string; label: string }[];
  acceptsCustom: boolean;
};

const contours = ["Wraparound", "Sculptural signet", "Open band"];
const silhouettes = ["Rounded silhouette", "Angular silhouette", "Twisted band"];
const fishMotifs = ["Koi fish", "Betta fish", "Goldfish", "Symbolic fish"];

// The local guide owns readiness and the question key. Only its current question has selectable options.
export function shapeDialogueQuestion(guide: Guide, refining: boolean): Question | undefined {
  if (!guide.question) return;
  if (!refining && !guide.motifUndecided && !guide.references.length && guide.motifs.length === 1 && guide.motifs[0] === "fish") {
    return {
      id: guide.question, kind: "motif", label: "Motif", text: "What kind of fish inspires you?",
      hint: "Choose the creature that best captures the form you imagine.",
      options: [...fishMotifs.map((value) => ({ id: value, value, label: value })),
        { id: "unsure", value: "I’m unsure", label: "I’m unsure" }], acceptsCustom: true,
    };
  }
  const options = guide.question === "style" ? silhouettes : contours;
  const hasReference = guide.references.length > 0;
  return {
    id: guide.question,
    kind: "direction",
    label: hasReference ? "Reference" : "Silhouette",
    hint: hasReference ? "Choose an outline, or describe the detail you want to carry into the ring."
      : "Choose a direction or describe the outline in your own words.",
    text: refining ? "What should change about this outline?"
      : hasReference ? "Which part of your reference should shape the ring?"
        : guide.novelMotif ? "Which contour or detail should carry that motif?"
          : guide.question === "style" ? "Which silhouette feels closest to your idea?"
            : "How should this idea take shape around the finger?",
    options: [
      ...options.map((value) => ({ id: value, value, label: value })),
      ...(hasReference ? [{ id: "reference-outline", value: "Reference outline", label: "Use the reference outline" }] : []),
    ],
    acceptsCustom: true,
  };
}

export function DesignGuideMessage({ question, ready, note, value, onAnswer, onReview }: {
  question?: Question; ready: boolean; note?: string; value: string;
  onAnswer: (value?: string) => void; onReview: () => void;
}) {
  if (!question && !ready) return null;
  const heading = question?.text ?? "Your shape is ready to review.";
  return <section className={styles.guide} aria-label="Design guide">
    <span role="status" className="sr-only">{heading}{note ? ` ${note}` : ""}</span>
    <p className={styles.speaker}>Studio guide</p>
    <div className={styles.guideCard}>
      <span className={styles.eyebrow}>{question?.label ?? "Shape direction"}</span>
      <h2>{heading}</h2>
      {question && <p>{question.hint}</p>}
      {note && <p>{note}</p>}
      {question ? <div className={styles.options} role="group" aria-label="Shape suggestions">
        {question.options.map((option) => <button key={option.id} type="button" aria-pressed={value === option.value} className={option.id === "unsure" ? styles.other : undefined}
          onClick={() => onAnswer(option.value)}>{value === option.value && <Check size={14} aria-hidden />}{option.label}</button>)}
        {question.acceptsCustom &&
          <button type="button" className={styles.other} onClick={() => onAnswer()}>Other idea</button>}
      </div> : <button type="button" className={styles.review} onClick={onReview}>Review shape prompt <span aria-hidden>↗</span></button>}
    </div>
  </section>;
}

type Message = AtelierCreativeState["messages"][number];

function DialogueMessage({ message, owner, current, onEdit }: { message: Message; owner: string; current?: boolean; onEdit?: () => void }) {
  return <article className={styles.turn} aria-label="Your idea">
    <div className={styles.speaker}>You {onEdit && message.text && <button type="button" className={styles.textAction} onClick={onEdit}>Edit</button>}</div>
    <div className={styles.message} data-current-message={current || undefined}>
    {message.text && <p dir="auto">{message.text}</p>}
    {Boolean(message.attachments?.length || message.inspiration?.length) && <ul className={styles.messageReferences} aria-label="Submitted references">
      {message.attachments?.map((item) => <AtelierAttachmentPreview key={item.id} item={item} owner={owner} />)}
      {message.inspiration?.map((id) => <AtelierInspirationPreview key={id} id={id} />)}
    </ul>}
    </div>
  </article>;
}

export function ShapeBriefSummary({ idea, motifs, form, hasReference, onEdit }: {
  idea?: string; motifs: readonly string[]; form: readonly string[]; hasReference?: boolean; onEdit?: () => void;
}) {
  return <dl className={styles.summary}>
    <div><dt>Original idea</dt><dd dir="auto">{idea || (hasReference ? "Shape inspired by your reference." : "No idea entered yet.")}</dd>
      {onEdit && <button type="button" className={styles.textAction} onClick={onEdit}>Edit idea</button>}</div>
    {motifs.length > 0 && <div><dt>Motif</dt><dd>{motifs.join(", ")}</dd></div>}
    {form.length > 0 && <div><dt>Silhouette</dt><dd>{form.join(", ")}</dd></div>}
  </dl>;
}

export const DialogueSendContext = createContext<(() => void) | undefined>(undefined);

export function FloatingDialogue({ owner, messages, active, compact, introduction, guide, brief, onEdit, children }: {
  owner: string; messages: readonly Message[]; active: boolean; compact: boolean;
  introduction?: ReactNode; guide?: ReactNode; brief?: ReactNode; onEdit?: (message: Message) => void; children: ReactNode;
}) {
  const reading = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const animations = useRef<Animation[]>([]);
  const previous = useRef<{ bounds: DOMRect; id?: string; follow: boolean; viewport: number }>(undefined);
  const newest = messages.at(-1);
  const newestId = newest?.id;

  function beforeSend() {
    const form = dock.current?.querySelector("form");
    if (!form) return;
    const scroll = reading.current;
    previous.current = { bounds: form.getBoundingClientRect(), id: newestId, viewport: window.innerWidth,
      follow: !scroll || scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 56 };
  }

  useLayoutEffect(() => {
    const first = previous.current;
    if (!first || first.id === newestId) return;
    previous.current = undefined;
    animations.current.forEach((animation) => animation.cancel());
    animations.current = [];
    const scroll = reading.current;
    if (first.follow && scroll) scroll.scrollTop = scroll.scrollHeight;
    if (prefersReducedMotion() || window.innerWidth !== first.viewport) return;
    const form = dock.current?.querySelector("form");
    const message = scene.current?.querySelector<HTMLElement>("[data-current-message]");
    if (!form || !message) return;
    const last = form.getBoundingClientRect();
    const target = message.getBoundingClientRect();
    const liftX = first.bounds.x + first.bounds.width / 2 - target.x - target.width / 2;
    const liftY = first.bounds.y - target.y;
    animations.current = [
      form.animate([
        { transform: `translate(${first.bounds.x - last.x}px, ${first.bounds.y - last.y}px) scale(${first.bounds.width / last.width}, ${Math.min(1.25, first.bounds.height / last.height)})`, transformOrigin: "top left" },
        { transform: "none", transformOrigin: "top left" },
      ], { duration: studioDialogueMotion.composer, easing: studioDialogueMotion.easing }),
      ...(first.follow ? [message.animate([
        { transform: `translate(${liftX}px, ${liftY}px) scale(.97)`, opacity: 0 },
        { opacity: 1, offset: .4 },
        { transform: "none", opacity: 1 },
      ], { duration: studioDialogueMotion.message, easing: studioDialogueMotion.easing })] : []),
    ];
  }, [newestId]);

  useLayoutEffect(() => {
    const cancel = () => { previous.current = undefined; animations.current.forEach((animation) => animation.cancel()); };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    window.addEventListener("resize", cancel);
    motion.addEventListener("change", cancel);
    return () => { cancel(); window.removeEventListener("resize", cancel); motion.removeEventListener("change", cancel); };
  }, []);

  return <div className={styles.scene} ref={scene} data-dialogue-active={active || undefined} data-dialogue-compact={compact || undefined}>
    {!active && introduction}
    {active && <header className={styles.dialogueHeader}><h2>Shape dialogue.</h2>{brief}</header>}
    <div className={styles.reading} ref={reading} data-lenis-prevent role="region" aria-label="Shape dialogue" tabIndex={active ? 0 : undefined}>
      {messages.length > 1 && <details className={styles.history}>
        <summary>Earlier ideas <span>{messages.length - 1}</span></summary>
        <ol>{messages.slice(0, -1).map((message) => <li key={message.id}><DialogueMessage message={message} owner={owner}
          onEdit={onEdit && (() => onEdit(message))} /></li>)}</ol>
      </details>}
      {newest && <DialogueMessage key={newest.id} message={newest} owner={owner} current onEdit={onEdit && (() => onEdit(newest))} />}
      {guide}
    </div>
    <div ref={dock} className={styles.dock}>
      <DialogueSendContext.Provider value={beforeSend}>{children}</DialogueSendContext.Provider>
    </div>
  </div>;
}
