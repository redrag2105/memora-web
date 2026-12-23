"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { memoryKitThumbnail, type MemoryLayout } from "@/lib/memory-kit";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { createDrawerMemoryOpening } from "@/components/showcase/digital-memory/digital-memory-motion";
import { EnvelopeScene, EnvelopeThumbnail } from "@/components/showcase/digital-memory/envelope-scene";
import { envelopeStyles, prepareEnvelope, type EnvelopeStyle } from "@/components/showcase/digital-memory/envelope-registry";
import discovery from "@/components/collection/product/memory-discovery-drawer.module.css";
import styles from "./memory-editor.module.css";

export type KeepsakeStep = 0 | 1 | 2 | 3;
const steps = ["Choose a letter", "Personalize", "Envelope", "Preview"] as const;

export function KeepsakeProgress({ step, furthest, onStep, disabled }: {
  step: KeepsakeStep; furthest: KeepsakeStep; onStep: (step: KeepsakeStep) => void; disabled?: boolean;
}) {
  return <nav className={styles.keepsakeProgress} aria-label="Memory design progress">
    {steps.map((label, index) => <button key={label} type="button" disabled={disabled || index > furthest}
      aria-current={step === index ? "step" : undefined} onClick={() => onStep(index as KeepsakeStep)}>
      <span aria-hidden>{index < furthest && step !== index ? <Check size={13} /> : `0${index + 1}`}</span>{label}
    </button>)}
  </nav>;
}

export type KeepsakeLetter = { key: string; name: string; layout?: MemoryLayout; previewOnly?: boolean };

export function KeepsakeGallery({ items, selected, onSelect, disabled, children }: {
  items: readonly KeepsakeLetter[]; selected?: string; onSelect: (id: string) => void; disabled?: boolean; children?: ReactNode;
}) {
  const [count, setCount] = useState<"all" | "one" | "multiple">("all");
  const current = items.find((item) => item.key === selected);
  const photoCount = (item: KeepsakeLetter) => item.layout?.layers.filter(({ type }) => type === "photo").length ?? 0;
  const visible = items.filter((item) => count === "all" || (count === "one" ? photoCount(item) === 1 : photoCount(item) > 1));
  return <div className={styles.keepsakeBook}>
    <section className={styles.letterCollection} aria-label="Letter collection">
      <div className={styles.collectionHeading}>
        <h3 className="font-serif text-2xl">Letter collection</h3>
        <select className={styles.photoFilter} aria-label="Filter by number of photos" value={count}
          onChange={(event) => setCount(event.currentTarget.value as typeof count)}>
          <option value="all">All formats</option><option value="one">One photo</option><option value="multiple">Two or more photos</option>
        </select>
      </div>
      <ul className={styles.letterGrid} aria-label="Template gallery" data-lenis-prevent>
        {visible.map((item) => <li key={item.key}>
          <button type="button" aria-pressed={item.key === selected} disabled={disabled} onClick={() => onSelect(item.key)}>
            {item.layout && <Image width={480} height={640} unoptimized loading="lazy" src={memoryKitThumbnail(item.layout)} alt="" />}
            <strong>{item.name}</strong>
            <small>{item.previewOnly ? "Preview only" : item.layout ? `${photoCount(item)} ${photoCount(item) === 1 ? "photo" : "photos"}` : "Default design"}</small>
            {item.key === selected && <Check size={15} className={styles.letterCheck} aria-hidden />}
          </button>
        </li>)}
      </ul>
      {visible.length === 0 && <p role="status" className="text-sm text-customer-muted">No letters match this format.</p>}
    </section>
    <figure className={styles.letterPreview}>
      {current?.layout && <Image key={current.key} width={480} height={640} unoptimized src={memoryKitThumbnail(current.layout)} alt={`${current.name} letter sample`} />}
      <figcaption className="font-serif text-2xl">{current?.name ?? "Choose a letter to preview"}</figcaption>
      {children}
    </figure>
  </div>;
}

export function KeepsakeEnvelope({ envelope, recommendation, onChoose, poster }: {
  envelope: EnvelopeStyle; recommendation: EnvelopeStyle; onChoose: (envelope: EnvelopeStyle) => void; poster: ReactNode;
}) {
  const [shown, setShown] = useState(envelope);
  const [previous, setPrevious] = useState<EnvelopeStyle>();
  const shownRef = useRef(envelope);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    prepareEnvelope(envelope).then(() => {
      if (!active) return;
      if (shownRef.current !== envelope) {
        setPrevious(prefersReducedMotion() ? undefined : shownRef.current);
        shownRef.current = envelope;
        setShown(envelope);
      }
      setFailed(false);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [envelope]);
  return <>
    <div className={styles.stationery}>
      <div className={styles.stationeryLetter} data-keepsake-letter>{poster}</div>
      <div className={styles.stationeryEnvelope}>
        {previous && <div className={styles.previousEnvelope}><EnvelopeThumbnail envelope={previous} eager /></div>}
        <div key={shown.id} data-crossfade={Boolean(previous)} onAnimationEnd={() => setPrevious(undefined)}>
          <EnvelopeThumbnail envelope={shown} eager />
        </div>
      </div>
    </div>
    {failed && <p role="status" className="text-sm text-customer-muted">The chosen envelope preview is unavailable.</p>}
    <ul className={styles.envelopeChoices} aria-label="Envelope styles">
      {envelopeStyles.map((item) => <li key={item.id}>
        <button type="button" aria-pressed={item.id === envelope.id} onClick={() => onChoose(item)}>
          <EnvelopeThumbnail envelope={item} />
          <span>{item.name}</span>
          {item.id === envelope.id && <Check size={15} className={styles.letterCheck} aria-hidden />}
        </button>
      </li>)}
    </ul>
    <p className={styles.recommended}>Recommended with this letter · {recommendation.name}</p>
  </>;
}

export function KeepsakeOpening({ envelope, poster }: { envelope: EnvelopeStyle; poster: ReactNode }) {
  const id = useId();
  const stage = useRef<HTMLDivElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const motion = useRef<ReturnType<typeof createDrawerMemoryOpening>>(undefined);
  const playback = useRef<gsap.core.Tween>(undefined);
  const [assets, setAssets] = useState<"loading" | "ready" | "failed">("loading");
  const [phase, setPhase] = useState<"closed" | "opening" | "revealed">("closed");
  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => { if (active) { active = false; setAssets("failed"); } }, 8000);
    void prepareEnvelope(envelope).then(() => { if (active) setAssets("ready"); }).catch(() => {
      if (active) setAssets("failed");
    }).finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); };
  }, [envelope]);
  useGSAP(() => {
    const root = stage.current;
    const scene = root?.querySelector<HTMLElement>("[data-memory-scene]");
    if (assets !== "ready" || !root || !scene) return;
    const opening = createDrawerMemoryOpening(root, scene, 512);
    if (!opening) return;
    motion.current = opening;
    opening.renderAt(phase === "revealed" ? opening.to : opening.from);
    return () => { playback.current?.kill(); playback.current = undefined; opening.dispose(); motion.current = undefined; };
  }, { scope: stage, dependencies: [assets], revertOnUpdate: true });

  function show(revealed: boolean) {
    playback.current?.kill();
    playback.current = undefined;
    const opening = motion.current;
    if (opening) opening.renderAt(revealed ? opening.to : opening.from);
    setPhase(revealed ? "revealed" : "closed");
  }
  function play() {
    const opening = motion.current;
    if (!opening || playback.current) return;
    if (prefersReducedMotion()) { show(true); return; }
    opening.renderAt(opening.from);
    setPhase("opening");
    playback.current = gsap.to(opening.score, { progress: opening.to, duration: 3.3, ease: "none",
      onComplete: () => { playback.current = undefined; setPhase("revealed"); } });
  }
  return <>
    <div ref={stage} id={id} className={`${discovery.stage} ${styles.openingStage}`} aria-busy={assets === "loading"} data-keepsake-phase={phase}>
      {assets === "ready" && <EnvelopeScene envelope={envelope} initial={false} onUnavailable={() => setAssets("failed")}>
        <div className={discovery.pocket} aria-hidden={phase !== "revealed"}><div className={discovery.print}>{poster}</div></div>
      </EnvelopeScene>}
      {assets === "loading" && <p className={discovery.stageStatus} role="status">Preparing your letter…</p>}
      {assets === "failed" && <div className={styles.openingFallback}>{poster}</div>}
    </div>
    {assets === "failed" ? <p role="status" className="text-sm text-customer-muted">The envelope couldn’t be opened. Your letter is shown above.</p>
      : <div className={styles.openingActions}>
        <Button ref={action} type="button" variant="customer-primary" size="customer" aria-controls={id}
          aria-disabled={assets !== "ready" || phase === "opening"} onClick={play}>
          {phase === "opening" ? "Opening the letter…" : phase === "revealed" ? "Replay opening" : "Open the letter"}
        </Button>
        <Button type="button" variant="customer-secondary" size="customer" aria-controls={id}
          onClick={() => { show(phase !== "revealed"); action.current?.focus({ preventScroll: true }); }}>
          {phase === "revealed" ? "Close envelope" : "Skip to letter"}
        </Button>
      </div>}
  </>;
}
