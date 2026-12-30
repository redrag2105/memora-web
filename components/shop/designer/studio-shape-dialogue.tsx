"use client";

import { createContext, useLayoutEffect, useRef, type ComponentPropsWithRef, type ReactNode } from "react";
import { Check, ChevronRight } from "lucide-react";
import type { AtelierCreativeState } from "@/lib/catalog/atelier-creative-state";
import { originalShapeGuidance } from "@/lib/catalog/original-shape-guidance";
import { motionEasing } from "@/lib/motion";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { AtelierAttachmentPreview, AtelierInspirationPreview } from "./atelier-attachments";
import { StudioPanelHeading } from "./studio/studio-shell";
import { useStudioArrival, useStudioContentReveal } from "./editorial/use-studio-content-reveal";
import styles from "./studio-shape-dialogue.module.css";

type Guide = ReturnType<typeof originalShapeGuidance.guide>;
type Question = {
  id: NonNullable<Guide["question"]>;
  kind: "motif" | "direction";
  text: string;
  options: readonly { id: string; value: string; label: string }[];
};

export function shapeDialogueQuestion(guide: Guide): Question | undefined {
  const question = guide.decision?.status === "NEED_INFO" && guide.decision.questions[0];
  if (!question || (question.id !== "motif" && question.id !== "style")) return;
  const motif = question.attribute === "variation" || question.attribute === "motif";
  return {
    id: question.id, kind: motif ? "motif" : "direction",
    text: question.text, options: question.suggested,
  };
}

const optionNotes: Readonly<Record<string, string>> = {
  Rounded: "Soft curves along the edges",
  Angular: "Clean, defined edges",
  "Low profile": "Close to the finger",
  "High profile": "A more prominent top",
  Tapered: "Narrows toward the palm",
  "Slender shank": "A fine band underneath",
  Wraparound: "Ends sweep past each other",
  "Sculptural signet": "A broad, raised face",
  "Open band": "A gap between the ends",
  "Rounded silhouette": "Soft, continuous curves",
  "Angular silhouette": "Sharp lines and defined edges",
  "Twisted band": "A turn along the band",
  "Koi fish": "A long, flowing body",
  "Betta fish": "Wide, rippling fins",
  Goldfish: "A rounded body and fan tail",
  "Symbolic fish": "A simplified outline",
};

// Additional shape notes use the same vocabulary as the local guide. Never
// replace a required clarification, or block review of an already valid brief.
function optionalDetail(form: readonly string[]) {
  if (!form.some(term => /rounded|angular|soft curves|geometric|twisted/i.test(term))) {
    return { text: "How should the edges feel?", suggested: ["Rounded", "Angular"] };
  }
  if (!form.some(term => /low profile|high profile|raised/i.test(term))) {
    return { text: "How high should the ring sit?", suggested: ["Low profile", "High profile"] };
  }
  if (!form.some(term => /tapered|slender shank|broad face/i.test(term))) {
    return { text: "How should the band narrow?", suggested: ["Tapered", "Slender shank"] };
  }
}

export function DesignGuideMessage({ question, ready, form, value, onAnswer, onReview }: {
  form?: readonly string[];
  question?: Question; ready: boolean; value: string;
  onAnswer: (value: string) => void; onReview: () => void;
}) {
  const detail = ready && form && !question ? optionalDetail(form) : undefined;
  const heading = question?.text ?? detail?.text ?? "Ready to review your ring shape?";
  const options = question?.options ?? detail?.suggested.map(label => ({ id: label, label, value: label }));
  const reply = useRef<HTMLElement>(null);
  useStudioArrival(reply, question || ready ? heading : "", "detail");
  if (!question && !ready) return null;
  return <section ref={reply} className={styles.guide} aria-label="Design guide">
    <span role="status" className="sr-only">{heading}</span>
    <div className={styles.guideBody}>
      <div className={styles.guideCard}>
        <p className={styles.speaker}>Memora{detail && " · Optional detail"}</p>
        <h2>{heading}</h2>
        {options && <div className={styles.options} role="group" aria-label="Shape suggestions">
          {options.map((option) => <button key={option.id} type="button" aria-pressed={value === option.value}
            className={option.id === "unsure" ? styles.other : undefined} onClick={() => onAnswer(option.value)}>
            <span>{option.label}{optionNotes[option.label] && <small>{optionNotes[option.label]}</small>}</span>
            {value === option.value ? <Check size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
          </button>)}
        </div>}
        {ready && !value.trim() && <button type="button" className={styles.review} onClick={onReview}>Review shape description</button>}
      </div>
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

export function ShapeBriefSummary({ idea, motifs, form, referenceCount = 0, onEdit }: {
  idea?: string; motifs: readonly string[]; form: readonly string[]; referenceCount?: number; onEdit?: () => void;
}) {
  const fields = [
    ["Inspiration", idea], ["Motif", motifs.join(", ")], ["Silhouette", form.join(", ")],
    ["References", referenceCount ? `${referenceCount} ${referenceCount === 1 ? "image" : "images"}` : undefined],
  ] as const;
  const visibleFields = fields.filter(([, value]) => Boolean(value));
  if (!visibleFields.length) return <p className="py-3 text-sm">Your answers will appear here as you describe the ring.</p>;
  return <dl className={styles.summary}>
    {visibleFields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd key={value} dir="auto">{value}</dd>
      {label === "Inspiration" && onEdit && <button type="button" className={styles.textAction} onClick={onEdit}>Edit idea</button>}</div>)}
  </dl>;
}

export function LivingBriefButton(props: ComponentPropsWithRef<"button">) {
  return <button {...props} type="button" className={styles.briefAction}>View design brief <ChevronRight size={15} aria-hidden /></button>;
}

export const DialogueSendContext = createContext<(() => (() => void) | undefined) | undefined>(undefined);

export function FloatingDialogue({ owner, messages, active, compact, introduction, guide, brief, briefPreview, onEdit, children, panel, notice, view = "dialogue" }: {
  owner: string; messages: readonly Message[]; active: boolean; compact: boolean;
  introduction?: ReactNode; guide?: ReactNode; brief?: ReactNode; briefPreview?: ReactNode;
  onEdit?: (message: Message) => void; children?: ReactNode;
  panel?: ReactNode; notice?: ReactNode; view?: string;
}) {
  const reading = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const phaseContent = useRef<HTMLDivElement>(null);
  useStudioContentReveal(phaseContent, view);
  const animation = useRef<Animation>(null);
  const previous = useRef<{ id?: string; follow: boolean }>(undefined);
  const newest = messages.at(-1);
  const newestId = newest?.id;

  function beforeSend() {
    const scroll = reading.current;
    const snapshot = { id: newestId,
      follow: !scroll || (!scroll.querySelector("details[open]") && scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 56) };
    previous.current = snapshot;
    return () => { if (previous.current === snapshot) previous.current = undefined; };
  }

  useLayoutEffect(() => {
    const first = previous.current;
    if (!first || first.id === newestId) return;
    previous.current = undefined;
    animation.current?.cancel();
    const scroll = reading.current;
    const following = first.follow && !scroll?.querySelector("details[open]");
    if (following && scroll) scroll.scrollTop = scroll.scrollHeight;
    if (!following || prefersReducedMotion()) return;
    const message = scene.current?.querySelector<HTMLElement>("[data-current-message]");
    animation.current = message?.animate([
      { transform: "translateY(5px)", opacity: .8 },
      { transform: "none", opacity: 1 },
    ], { duration: 380, easing: motionEasing.standard }) ?? null;
  }, [newestId]);

  useLayoutEffect(() => {
    const cancel = () => { previous.current = undefined; animation.current?.cancel(); };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    window.addEventListener("resize", cancel);
    motion.addEventListener("change", cancel);
    return () => { cancel(); window.removeEventListener("resize", cancel); motion.removeEventListener("change", cancel); };
  }, []);

  return <div className={styles.scene} ref={scene} data-dialogue-active={active || undefined} data-dialogue-compact={compact || undefined}>
    {!panel && !active && introduction && <div className={styles.introduction}>{introduction}</div>}
    {!panel && active && !compact && <header className="sr-only">
      <StudioPanelHeading id="creation-title" as="h1" compact accent="shape.">Define your ring</StudioPanelHeading>
    </header>}
    {active && brief && <aside className={styles.livingBrief} aria-label="Design brief">
      <div className={styles.briefPreview}><h2>Design brief</h2>{briefPreview}</div>
      {brief}
    </aside>}
    {panel ? <div className={styles.phasePanel} role="region" aria-label="Shape study" tabIndex={0} data-lenis-prevent>
      <div ref={phaseContent}>{panel}</div>
    </div> : <>
    <div className={styles.reading} ref={reading} data-lenis-prevent role="region" aria-label="Shape dialogue" tabIndex={active ? 0 : undefined}
      onScroll={(event) => {
        const pending = previous.current;
        if (!pending || pending.id !== newestId) return;
        const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
        pending.follow = !event.currentTarget.querySelector("details[open]") && scrollHeight - scrollTop - clientHeight < 56;
      }}>
      {notice}
      {messages.length > 1 && <details className={styles.history}>
        <summary>Earlier ideas <span>{messages.length - 1}</span></summary>
        <ol>{messages.slice(0, -1).map((message) => <li key={message.id}><DialogueMessage message={message} owner={owner}
          onEdit={onEdit && (() => onEdit(message))} /></li>)}</ol>
      </details>}
      {newest && <DialogueMessage key={newest.id} message={newest} owner={owner} current onEdit={onEdit && (() => onEdit(newest))} />}
      {active && guide}
    </div>
    <div className={styles.dock}>
      <DialogueSendContext.Provider value={beforeSend}>{children}</DialogueSendContext.Provider>
    </div>
    </>}
  </div>;
}
