"use client";

import { Check, ChevronDown } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { StandardConfirmation } from "@/components/ui/folio-dialogs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { memoryKitThumbnail, type MemoryLayout } from "@/lib/memory-kit";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { reducedMotionQuery } from "@/lib/motion";
import { createDrawerMemoryOpening } from "@/components/showcase/digital-memory/digital-memory-motion";
import { EnvelopeScene, EnvelopeThumbnail } from "@/components/showcase/digital-memory/envelope-scene";
import { envelopeStyles, prepareEnvelope, type EnvelopeStyle } from "@/components/showcase/digital-memory/envelope-registry";
import discovery from "@/components/collection/product/memory-discovery-drawer.module.css";
import styles from "./memory-editor.module.css";

export type KeepsakeStep = 0 | 1 | 2 | 3;
export const keepsakeStepLabels = ["Choose a letter", "Personalize", "Envelope", "Preview"] as const;

export function KeepsakeProgress({ step, furthest, onStep, disabled }: {
  step: KeepsakeStep; furthest: KeepsakeStep; onStep: (step: KeepsakeStep) => void; disabled?: boolean;
}) {
  return <nav className={styles.keepsakeProgress} data-progress={furthest} aria-label="Memory design progress">
    {keepsakeStepLabels.map((label, index) => <button key={label} type="button" disabled={disabled || index > furthest}
      aria-current={step === index ? "step" : undefined} data-complete={index < furthest} onClick={() => onStep(index as KeepsakeStep)}>
      <span className={styles.stepMark} aria-hidden>{index < furthest && step !== index ? <Check size={13} /> : <i />}</span>
      <span>{label}{index < furthest && step !== index && <span className="sr-only">, complete</span>}</span>
    </button>)}
  </nav>;
}

export type KeepsakeLetter = { key: string; name: string; layout?: MemoryLayout; previewOnly?: boolean };
export type KeepsakeGalleryFilter = "all" | "one" | "multiple";

export function ConfirmLetterChange({ open, onOpenChange, onConfirm }: {
  open: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void;
}) {
  return <StandardConfirmation atelierMotion open={open} onOpenChange={onOpenChange} onConfirm={onConfirm}
    title="Change to this letter?" description="Compatible edits will carry over. Fields or photos without a matching space will be omitted."
    cancelLabel="Keep current letter" confirmLabel="Change letter" />;
}

export function KeepsakeGallery({ items, selected, onSelect, disabled, children, filter, scrollRef }: {
  items: readonly KeepsakeLetter[]; selected?: string; onSelect: (id: string) => void; disabled?: boolean; children?: ReactNode;
  filter?: { value: KeepsakeGalleryFilter; onChange: (value: KeepsakeGalleryFilter) => void };
  scrollRef?: RefObject<number>;
}) {
  const [localFilter, setLocalFilter] = useState<KeepsakeGalleryFilter>("all");
  const count = filter?.value ?? localFilter;
  const list = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const region = list.current;
    if (region && scrollRef) region.scrollTop = scrollRef.current;
  }, [scrollRef]);
  const current = items.find((item) => item.key === selected);
  const photoCount = (item: KeepsakeLetter) => item.layout?.layers.filter(({ type }) => type === "photo").length ?? 0;
  const visible = items.filter((item) => count === "all" || (count === "one" ? photoCount(item) === 1 : photoCount(item) > 1));
  return <div className={styles.keepsakeBook}>
    <section className={styles.letterCollection} aria-label="Letter collection">
      <div className={styles.collectionHeading}>
        <h3 className="font-serif text-xl">Letter collection</h3>
        <Select value={count} disabled={disabled} onValueChange={(value) => {
            (filter?.onChange ?? setLocalFilter)(value as KeepsakeGalleryFilter);
            if (list.current) list.current.scrollTop = 0;
            if (scrollRef) scrollRef.current = 0;
          }}>
          <SelectTrigger className={styles.photoFilter} aria-label="Filter by number of photos"
            indicator={<ChevronDown size={15} strokeWidth={1.7} aria-hidden />}><SelectValue /></SelectTrigger>
          <SelectContent className={styles.photoFilterMenu} align="end" sideOffset={6} collisionPadding={12} data-lenis-prevent>
            <SelectItem value="all">All formats</SelectItem>
            <SelectItem value="one">One photo</SelectItem>
            <SelectItem value="multiple">Two or more photos</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <ul ref={list} className={styles.letterGrid} aria-label="Template gallery" data-lenis-prevent
        onScroll={(event) => { if (scrollRef) scrollRef.current = event.currentTarget.scrollTop; }}>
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
      {current?.layout && <LetterSample src={memoryKitThumbnail(current.layout)} name={current.name} />}
      <figcaption className="font-serif text-2xl">{current?.name ?? "Choose a letter to preview"}</figcaption>
    </figure>
    {children && <div className={styles.galleryActions}>{children}</div>}
  </div>;
}

function LetterSample({ src, name }: { src: string; name: string }) {
  const [sample, setSample] = useState({ src, name });
  const [previous, setPrevious] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const image = new window.Image();
    image.src = src;
    void image.decode().then(() => {
      if (!active) return;
      setFailed(false);
      if (sample.src !== src) {
        setPrevious(prefersReducedMotion() ? undefined : sample.src);
        setSample({ src, name });
      }
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [src, name, sample.src]);
  return <div className={styles.letterSample} aria-busy={src !== sample.src && !failed}>
    {previous && <Image className={styles.previousLetter} src={previous} width={480} height={640} unoptimized alt="" />}
    <Image key={sample.src} width={480} height={640} unoptimized src={sample.src} alt={`${sample.name} letter sample`}
      data-crossfade={Boolean(previous)} onAnimationEnd={() => setPrevious(undefined)} />
    {failed && <span role="status" className="text-sm text-customer-muted">Letter sample unavailable.</span>}
  </div>;
}

export function KeepsakeEnvelope({ envelope, recommendation, onChoose, onPending, poster }: {
  envelope: EnvelopeStyle; recommendation: EnvelopeStyle; onChoose: (envelope: EnvelopeStyle) => void; poster: ReactNode;
  onPending: (pending: boolean) => void;
}) {
  const [previous, setPrevious] = useState<EnvelopeStyle>();
  const [pending, setPending] = useState<EnvelopeStyle>();
  const [failed, setFailed] = useState<EnvelopeStyle>();
  const [opened, setOpened] = useState(false);
  const request = useRef<AbortController>(null);
  useEffect(() => () => { request.current?.abort(); onPending(false); }, [onPending]);

  async function choose(item: EnvelopeStyle) {
    if (item.id === pending?.id) return;
    if (item.id === envelope.id && !pending && failed?.id !== item.id) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPending(item);
    onPending(true);
    setFailed(undefined);
    const timeout = window.setTimeout(() => {
      if (controller.signal.aborted) return;
      controller.abort();
      setFailed(item);
      setPending(undefined);
      onPending(false);
    }, 8000);
    try {
      await prepareEnvelope(item, opened ? "open" : "sealed");
      if (controller.signal.aborted) return;
      if (item.id !== envelope.id) setPrevious(opened || prefersReducedMotion() ? undefined : envelope);
      onChoose(item);
      if (!opened) void prepareEnvelope(item).catch(() => { /* Opening offers its existing retry and letter fallback. */ });
    } catch {
      if (!controller.signal.aborted) setFailed(item);
    } finally {
      window.clearTimeout(timeout);
      if (!controller.signal.aborted) { setPending(undefined); onPending(false); }
    }
  }
  return <>
    <div className={styles.stationery} role="group" aria-label="Letter and envelope pairing">
      <div className={styles.stationeryLetter} data-keepsake-letter>{poster}</div>
      <div className={styles.stationeryEnvelope} aria-busy={Boolean(pending)}>
        {previous && <div className={styles.previousEnvelope}><EnvelopeThumbnail envelope={previous} eager /></div>}
        <div key={envelope.id} data-crossfade={Boolean(previous)} onAnimationEnd={() => setPrevious(undefined)}>
          {opened ? <OpenedEnvelope envelope={envelope} onUnavailable={() => { setOpened(false); setFailed(envelope); }} />
            : <EnvelopeThumbnail envelope={envelope} eager />}
        </div>
      </div>
    </div>
    <div className={styles.envelopeModes} role="group" aria-label="Envelope view">
      <button type="button" aria-pressed={!opened} onClick={() => { setPrevious(undefined); setOpened(false); }}>Sealed</button>
      <button type="button" aria-pressed={opened} onClick={() => { setPrevious(undefined); setOpened(true); }}>Open flap</button>
    </div>
    {pending && <p className={styles.recommended} role="status">Preparing {pending.name}…</p>}
    {failed && <div className="flex flex-wrap items-center gap-2 text-sm text-customer-muted">
      <span role="status">{failed.name} couldn’t be loaded.</span>
      <Button type="button" size="customer" variant="customer-tertiary" onClick={() => { void choose(failed); }}>Retry envelope</Button>
    </div>}
    <ul className={styles.envelopeChoices} aria-label="Envelope styles">
      {envelopeStyles.map((item) => <li key={item.id}>
        <button type="button" aria-pressed={item.id === envelope.id} aria-busy={item.id === pending?.id}
          onClick={() => { void choose(item); }}>
          <EnvelopeThumbnail envelope={item} />
          <span>{item.name}</span>
          {item.id === envelope.id && <Check size={15} className={styles.letterCheck} aria-hidden />}
        </button>
      </li>)}
    </ul>
    <p className={styles.recommended}>Recommended with this letter · {recommendation.name}</p>
  </>;
}

function OpenedEnvelope({ envelope, onUnavailable }: { envelope: EnvelopeStyle; onUnavailable: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const root = stage.current;
    const scene = root?.querySelector<HTMLElement>("[data-memory-scene]");
    if (!root || !scene) return;
    const opening = createDrawerMemoryOpening(root, scene);
    if (!opening) return;
    opening.renderAt(opening.opened);
    return () => opening.dispose();
  }, { scope: stage });
  return <div ref={stage} className={styles.openedEnvelope} aria-hidden>
    <EnvelopeScene envelope={envelope} initial={false} onUnavailable={onUnavailable} />
  </div>;
}

export function KeepsakeOpening({ envelope, poster }: { envelope: EnvelopeStyle; poster: ReactNode }) {
  const id = useId();
  const stage = useRef<HTMLDivElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const motion = useRef<ReturnType<typeof createDrawerMemoryOpening>>(undefined);
  const playback = useRef<gsap.core.Tween>(undefined);
  const [assets, setAssets] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<"closed" | "opening" | "revealed">("closed");
  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => { if (active) { active = false; setAssets("failed"); } }, 8000);
    void prepareEnvelope(envelope).then(() => { if (active) setAssets("ready"); }).catch(() => {
      if (active) setAssets("failed");
    }).finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); };
  }, [envelope, attempt]);
  useGSAP(() => {
    if (assets !== "ready") return;
    const root = stage.current;
    const scene = root?.querySelector<HTMLElement>("[data-memory-scene]");
    const opening = root && scene ? createDrawerMemoryOpening(root, scene, 512) : undefined;
    if (!opening) { setAssets("failed"); return; }
    motion.current = opening;
    opening.renderAt(phase === "revealed" ? opening.to : opening.from);
    return () => { playback.current?.kill(); playback.current = undefined; opening.dispose(); motion.current = undefined; };
  }, { scope: stage, dependencies: [assets], revertOnUpdate: true });
  useEffect(() => {
    const preference = window.matchMedia(reducedMotionQuery);
    function revealIfReduced() {
      if (!preference.matches || !playback.current) return;
      playback.current.kill();
      playback.current = undefined;
      const opening = motion.current;
      if (opening) opening.renderAt(opening.to);
      setPhase("revealed");
    }
    preference.addEventListener("change", revealIfReduced);
    return () => preference.removeEventListener("change", revealIfReduced);
  }, []);

  function show(revealed: boolean) {
    playback.current?.kill();
    playback.current = undefined;
    const opening = motion.current;
    if (opening) opening.renderAt(revealed ? opening.to : opening.from);
    setPhase(revealed ? "revealed" : "closed");
  }
  function play() {
    const opening = motion.current;
    if (assets !== "ready" || !opening || playback.current) return;
    if (prefersReducedMotion()) { show(true); return; }
    opening.renderAt(opening.from);
    setPhase("opening");
    playback.current = gsap.to(opening.score, { progress: opening.to, duration: 2.65, ease: "none",
      onComplete: () => { playback.current = undefined; setPhase("revealed"); } });
  }
  return <>
    <div ref={stage} id={id} className={`${discovery.stage} ${styles.openingStage}`} aria-busy={assets === "loading"} data-keepsake-phase={phase}>
      {assets === "ready" && <EnvelopeScene envelope={envelope} initial={false} onUnavailable={() => setAssets("failed")}>
        <div className={discovery.pocket} aria-hidden={phase !== "revealed"}><div className={discovery.print}>{poster}</div></div>
      </EnvelopeScene>}
      {assets === "loading" && phase !== "revealed" && <p className={discovery.stageStatus} role="status">Preparing your envelope…</p>}
      {(assets === "failed" || assets === "loading" && phase === "revealed") && <div className={styles.openingFallback}>{poster}</div>}
    </div>
    {assets === "failed" ? <div className={styles.openingActions}>
      <p role="status" className="text-sm text-customer-muted">The envelope couldn’t be opened. Your letter is shown above.</p>
      <Button type="button" size="customer" variant="customer-secondary" onClick={() => { setAssets("loading"); setAttempt(attempt + 1); }}>
        Retry opening
      </Button>
    </div>
      : <div className={styles.openingActions}>
        <Button ref={action} type="button" variant="customer-secondary" size="customer" aria-controls={id}
          aria-disabled={assets !== "ready" || phase === "opening"} onClick={play}>
          {phase === "opening" ? "Opening the letter…" : phase === "revealed" ? "Replay opening" : "Open the letter"}
        </Button>
        <Button type="button" variant="customer-tertiary" size="customer" aria-controls={id}
          onClick={() => { show(phase !== "revealed"); action.current?.focus({ preventScroll: true }); }}>
          {phase === "revealed" ? "Close envelope" : "Skip to letter"}
        </Button>
      </div>}
  </>;
}
