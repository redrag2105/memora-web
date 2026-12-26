"use client";

import { createContext, useLayoutEffect, useRef, type ComponentPropsWithRef, type ReactNode } from "react";
import { Check, ChevronRight } from "lucide-react";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import type { AtelierCreativeState } from "@/lib/catalog/atelier-creative-state";
import { originalShapeGuidance } from "@/lib/catalog/original-shape-guidance";
import { studioDialogueMotion } from "@/lib/motion";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { AtelierAttachmentPreview, AtelierInspirationPreview } from "./atelier-attachments";
import { StudioPanelHeading } from "./studio/studio-shell";
import styles from "./studio-shape-dialogue.module.css";

type Guide = ReturnType<typeof originalShapeGuidance.guide>;
type Question = {
  id: NonNullable<Guide["question"]>;
  kind: "motif" | "direction";
  topic: string;
  text: string;
  options: readonly { id: string; value: string; label: string }[];
  acceptsCustom: boolean;
};

export function shapeDialogueQuestion(guide: Guide): Question | undefined {
  const question = guide.decision?.status === "NEED_INFO" && guide.decision.questions[0];
  if (!question || (question.id !== "motif" && question.id !== "style")) return;
  const motif = question.attribute === "variation" || question.attribute === "motif";
  return {
    id: question.id, kind: motif ? "motif" : "direction",
    topic: motif ? "Motif" : question.attribute === "reference" ? "Reference" : "Silhouette",
    text: question.text, options: question.suggested, acceptsCustom: question.acceptsCustom,
  };
}

export function DesignGuideMessage({ question, ready, value, onAnswer, onReview }: {
  question?: Question; ready: boolean; value: string;
  onAnswer: (value?: string) => void; onReview: () => void;
}) {
  if (!question && !ready) return null;
  const heading = question?.text ?? "Review your shape direction.";
  return <section className={styles.guide} aria-label="Design guide">
    <span role="status" className="sr-only">{heading}</span>
    <div className={styles.avatar}><MemoraBrandLogo variant="ocean" layout="symbol" decorative /></div>
    <div className={styles.guideBody}>
      <p className={styles.guideIdentity}>MEMORA</p>
      <div className={styles.guideCard}>
        <p className={styles.topic}>{question?.topic ?? "Shape direction"}</p>
        <h2>{heading}</h2>
        {question ? <div className={styles.options} role="group" aria-label="Shape suggestions">
          {question.options.map((option) => <button key={option.id} type="button" aria-pressed={value === option.value}
            className={option.id === "unsure" ? styles.other : undefined} onClick={() => onAnswer(option.value)}>
            <span>{option.label}</span>{value === option.value ? <Check size={15} aria-hidden /> : <ChevronRight size={15} aria-hidden />}
          </button>)}
        </div> : <button type="button" className={styles.review} onClick={onReview}>Review shape prompt</button>}
        {question?.acceptsCustom && <button type="button" className={styles.customReply} onClick={() => onAnswer()}>I have another idea</button>}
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
  if (!visibleFields.length) return null;
  return <dl className={styles.summary}>
    {visibleFields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd key={value} dir="auto">{value}</dd>
      {label === "Inspiration" && onEdit && <button type="button" className={styles.textAction} onClick={onEdit}>Edit idea</button>}</div>)}
  </dl>;
}

export function LivingBriefButton(props: ComponentPropsWithRef<"button">) {
  return <button {...props} type="button" className={styles.briefAction}>View full brief <ChevronRight size={15} aria-hidden /></button>;
}

export const DialogueSendContext = createContext<(() => (() => void) | undefined) | undefined>(undefined);

export function FloatingDialogue({ owner, messages, active, compact, introduction, guide, brief, briefPreview, onEdit, children }: {
  owner: string; messages: readonly Message[]; active: boolean; compact: boolean;
  introduction?: ReactNode; guide?: ReactNode; brief?: ReactNode; briefPreview?: ReactNode;
  onEdit?: (message: Message) => void; children: ReactNode;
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
    const snapshot = { bounds: form.getBoundingClientRect(), id: newestId, viewport: window.innerWidth,
      follow: !scroll || (!scroll.querySelector("details[open]") && scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 56) };
    previous.current = snapshot;
    return () => { if (previous.current === snapshot) previous.current = undefined; };
  }

  useLayoutEffect(() => {
    const first = previous.current;
    if (!first || first.id === newestId) return;
    previous.current = undefined;
    animations.current.forEach((animation) => animation.cancel());
    animations.current = [];
    const scroll = reading.current;
    const following = first.follow && !scroll?.querySelector("details[open]");
    if (following && scroll) scroll.scrollTop = scroll.scrollHeight;
    if (prefersReducedMotion() || window.innerWidth !== first.viewport) return;
    const form = dock.current?.querySelector("form");
    const message = scene.current?.querySelector<HTMLElement>("[data-current-message]");
    if (!form || !message) return;
    const last = form.getBoundingClientRect();
    const target = message.getBoundingClientRect();
    const liftY = Math.max(-18, Math.min(18, first.bounds.y - target.y));
    animations.current = [
      form.animate([
        { transform: `translateY(${Math.max(-16, Math.min(16, first.bounds.y - last.y))}px)` },
        { transform: "none" },
      ], { duration: studioDialogueMotion.composer, easing: studioDialogueMotion.easing }),
      ...(following ? [message.animate([
        { transform: `translateY(${liftY}px)`, opacity: .45 },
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
    {active && !compact && <header className={styles.chapterHeader}>
      <StudioPanelHeading id="creation-title" as="h1" compact eyebrow="Shape design" accent="dialogue.">Shape</StudioPanelHeading>
    </header>}
    {active && brief && <aside className={styles.livingBrief} aria-label="Design brief">
      <div className={styles.briefPreview}><h2>Design brief</h2>{briefPreview}</div>
      {brief}
    </aside>}
    <div className={styles.reading} ref={reading} data-lenis-prevent role="region" aria-label="Shape dialogue" tabIndex={active ? 0 : undefined}
      onScroll={(event) => {
        const pending = previous.current;
        if (!pending || pending.id !== newestId) return;
        const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
        pending.follow = !event.currentTarget.querySelector("details[open]") && scrollHeight - scrollTop - clientHeight < 56;
      }}>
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
