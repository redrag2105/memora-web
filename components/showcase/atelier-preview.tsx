"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { ArrowUp, Moon, Pause, Play, RotateCcw, Rotate3D, Shuffle, Sun } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { DesignFromScratchLink } from "@/components/ui/design-from-scratch-link";
import { gemstoneSwatchColor } from "@/lib/catalog/gemstone-preview";
import { reducedMotionQuery } from "@/lib/motion";
import { gsap, requestScrollRefresh, useGSAP } from "@/lib/gsap-setup";
import { RingCanvasErrorBoundary } from "./ring-canvas-error-boundary";
import { atelierConcepts, realizeConcept, stoneLabel, surpriseConcept } from "./atelier-concepts";
import { observeAtelierCurtain } from "./atelier-curtain";
import {
  allowsAtelierPackage, atelierForms, atelierGemstones, atelierPackageLabel, atelierPackages, atelierPoster, gemstoneFinish,
  illustrationForms, readAtelierForm, reconcileAtelier, rememberAtelierSelection, restoreAtelierSelection,
  type AtelierFinish, type AtelierForm, type AtelierPackage, type AtelierSelection, type AtelierStone,
} from "./atelier-materials";
import type { AtelierFocus, AtelierOrbit } from "./atelier-sculpture";
import styles from "./atelier-preview.module.css";

const Sculpture = dynamic(() => import("./atelier-sculpture"), { ssr: false });
const limitPitch = gsap.utils.clamp(-.64, .64);
const fullTurn = 2 * Math.PI;
const tools = ["metal", "stone", "engraving"] as const;
type Tool = typeof tools[number];
const toolLabel = { metal: "Metal", stone: "Stone", engraving: "Engraving" } as const;
const markAsset = { NONE: "mark-blank", FINGERPRINT: "mark-fingerprint", SOUNDWAVE: "mark-soundwave" } as const;
const dockHover = "(any-hover: hover) and (any-pointer: fine)";
const themeKey = "memora.atelier.theme";
type Theme = "light" | "dark";
type Drag = { id: number; x: number; y: number; time: number; vx: number; vy: number; intent: boolean };
type Proposal = { selection: AtelierSelection; message: string; confirm: string };
type Pending = { selection: AtelierSelection; concept: string };
type Idea = { concept: { key: string }; base: AtelierSelection };

const stoneName = (stone: Pick<AtelierStone, "name">) => stoneLabel(stone).replace("Lab-Grown Diamond", "Lab diamond");

function studioHref({ form, finish, package: pack, stones }: AtelierSelection) {
  if (form.illustration) return `/design/${form.templateId}`;
  const options = new URLSearchParams({ variant: finish.variantId, package: pack });
  if (stones.length) options.set("stones", stones.map(({ slotNumber, optionId }) => `${slotNumber}:${optionId}`).join(","));
  return `/design/${form.templateId}?${options}`;
}

/** A cut stone seen from above: a table, star and kite facets over the stone's own color. */
function GemGlyph({ color, oval }: { color: string; oval: boolean }) {
  const id = useId();
  const point = (radius: number, index: number, count: number, turn = 0) => {
    const angle = (index + turn) / count * fullTurn - Math.PI / 2;
    return [20 + radius * Math.cos(angle), 20 + radius * Math.sin(angle)].map((value) => value.toFixed(2)).join(" ");
  };
  const table = Array.from({ length: 8 }, (_, index) => point(8.4, index, 8)).join(" ");
  const facets = Array.from({ length: 8 }, (_, index) =>
    `M${point(8.4, index, 8)}L${point(17, index, 8, .5)}L${point(8.4, index + 1, 8)}M${point(17, index, 8, .5)}L${point(17, index + 1, 8)}`).join("");
  return <svg viewBox="0 0 40 40" className={styles.gemGlyph} aria-hidden>
    <defs>
      <radialGradient id={`${id}-light`} cx=".34" cy=".28" r=".75">
        <stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset=".45" stopColor="#fff" stopOpacity=".12" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-depth`} cx=".5" cy=".55" r=".55">
        <stop offset=".55" stopColor="#0b1928" stopOpacity="0" /><stop offset="1" stopColor="#0b1928" stopOpacity=".42" />
      </radialGradient>
    </defs>
    <g transform={oval ? "translate(20 20) rotate(-18) scale(.76 1) translate(-20 -20)" : undefined}>
      <circle cx="20" cy="20" r="17" fill={color} />
      <circle cx="20" cy="20" r="17" fill={`url(#${id}-depth)`} />
      {Array.from({ length: 8 }, (_, index) => <polygon key={index}
        points={[point(8.4, index, 8), point(17, index, 8, .5), point(8.4, index + 1, 8)].join(" ")}
        fill={index % 3 === 1 ? "#10263d" : "#f1f8ff"} opacity={[.26, .29, .52, .12, .17, .32, .43, .14][index]} />)}
      <polygon points={table} fill="#ffffff" fillOpacity=".18" stroke="#33465a" strokeOpacity=".32" strokeWidth=".7" />
      <path d={facets} fill="none" stroke="#33465a" strokeOpacity=".3" strokeWidth=".7" strokeLinejoin="round" />
      <path d={facets} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".45" strokeLinejoin="round" />
      <circle cx="20" cy="20" r="17" fill={`url(#${id}-light)`} />
      <circle cx="20" cy="20" r="16.7" fill="none" stroke="#0b1928" strokeOpacity=".18" strokeWidth=".6" />
    </g>
  </svg>;
}

function SurfaceSample({ asset }: { asset: string }) {
  return <Image src={`/showcase/atelier/${asset}.webp`} alt="" width={192} height={192} unoptimized className={styles.sample} />;
}

function StoneSample({ stone }: { stone?: AtelierStone }) {
  return stone
    ? <GemGlyph color={gemstoneSwatchColor(stone.color) ?? "#c9d4df"} oval={/oval/i.test(stone.shape ?? stone.name)} />
    : <span className={styles.emptySeat} aria-hidden />;
}

function PromptLine({ text, animate, reduced }: { text: string; animate: boolean; reduced: boolean }) {
  const line = useRef<HTMLParagraphElement>(null);
  const typed = useRef<HTMLSpanElement>(null);
  const remaining = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const row = line.current;
    const visible = typed.current;
    const hidden = remaining.current;
    if (!animate || reduced || !row || !visible || !hidden) return;
    const progress = { count: 0 };
    let lastCount = -1;
    const write = () => {
      const count = Math.floor(progress.count);
      if (count === lastCount) return;
      // The invisible suffix keeps the final line breaks while the prompt is typed.
      visible.textContent = text.slice(0, count);
      hidden.textContent = text.slice(count);
      lastCount = count;
    };
    const finish = () => {
      row.removeAttribute("data-typing");
      visible.textContent = text;
      hidden.textContent = "";
    };
    row.setAttribute("data-typing", "");
    write();
    const typing = gsap.to(progress, {
      count: text.length, duration: gsap.utils.clamp(.48, .88, text.length * .01),
      ease: "none", onUpdate: write, onComplete: finish,
    });
    return () => { typing.kill(); finish(); };
  }, [animate, reduced, text]);

  return <p className={styles.promptLine} ref={line} aria-hidden="true">
    <span className={styles.promptTyped} ref={typed}>{text}</span>
    <span className={styles.promptRemaining} ref={remaining} />
  </p>;
}

export function AtelierPreview() {
  const section = useRef<HTMLElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const sculpture = useRef<HTMLDivElement>(null);
  const orbit = useRef<AtelierOrbit>({ yaw: 0, pitch: 0, dragging: false });
  const drag = useRef<Drag | undefined>(undefined);
  const inertia = useRef<gsap.core.Tween | undefined>(undefined);
  const pending = useRef<Pending | undefined>(undefined);
  const toolRefs = useRef<Partial<Record<Tool, HTMLButtonElement | null>>>({});
  const hoveredTool = useRef<Tool | undefined>(undefined);
  const seenPrompts = useRef(new Set<string>());
  const [near, setNear] = useState(false);
  const [warmed, setWarmed] = useState(false);
  const [canRender, setCanRender] = useState(false);
  const [inView, setInView] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [forms, setForms] = useState<AtelierForm[]>();
  const [selection, setSelection] = useState<AtelierSelection>();
  const [request, setRequest] = useState<Pending>();
  const [conceptKey, setConceptKey] = useState<string>();
  const [draftKey, setDraftKey] = useState<string>();
  const [typePrompt, setTypePrompt] = useState(false);
  const [tool, setTool] = useState<Tool>();
  const [seat, setSeat] = useState<number>();
  const [focus, setFocus] = useState<AtelierFocus>();
  const [proposal, setProposal] = useState<Proposal>();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [failedPoster, setFailedPoster] = useState<string>();
  const [theme, setTheme] = useState<Theme>("light");
  const baseId = "atelier-preview";
  const onInvalidate = useCallback((invalidate?: () => void) => { orbit.current.invalidate = invalidate; }, []);

  const settle = useCallback((yaw: number, pitch: number, duration: number) => {
    const view = orbit.current;
    if (view.dragging || drag.current) return;
    setAutoRotate(false);
    inertia.current?.kill();
    if (window.matchMedia(reducedMotionQuery).matches) {
      view.yaw = yaw;
      view.pitch = limitPitch(pitch);
      view.invalidate?.();
      return;
    }
    inertia.current = gsap.to(view, { yaw, pitch: limitPitch(pitch), duration, ease: "power3.out", onUpdate: () => view.invalidate?.() });
  }, []);

  const faceViewer = useCallback((duration = .8) => {
    settle(Math.round(orbit.current.yaw / fullTurn) * fullTurn, 0, duration);
  }, [settle]);

  const onReady = useCallback((formId: string, incoming?: AtelierSelection) => {
    const next = pending.current;
    if (next && next.selection === incoming && next.selection.form.templateId === formId) {
      setSelection(next.selection);
      setConceptKey(next.concept);
      pending.current = undefined;
      setRequest(undefined);
      if (next.selection.package === "NONE") faceViewer(.74);
      else setFocus({ kind: "engraving", formId });
    }
    setReady(true);
  }, [faceViewer]);

  const onModelError = useCallback((formId: string) => {
    const next = pending.current;
    if (next?.selection.form.templateId === formId) {
      pending.current = undefined;
      setRequest(undefined);
      setNotice(`The ${next.selection.form.title} could not be opened. Select the arrow to retry.`);
    } else {
      setFailed(true);
      setReady(false);
    }
  }, []);

  const onContextLoss = useCallback(() => {
    pending.current = undefined;
    setRequest(undefined);
    setFailed(true);
    setReady(false);
    setAutoRotate(false);
  }, []);

  useLayoutEffect(() => {
    const node = section.current;
    const studio = room.current;
    const view = sculpture.current;
    if (!node || !studio || !view) return;
    const preference = matchMedia(reducedMotionQuery);
    const sync = () => {
      setReduced(preference.matches);
      setCanRender(Boolean(window.WebGL2RenderingContext) && !document.hidden);
      if (document.hidden) setReady(false);
      if (preference.matches) inertia.current?.kill();
    };
    sync();
    preference.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    const observer = new IntersectionObserver(([entry]) => {
      setNear(entry.isIntersecting);
      if (!entry.isIntersecting) {
        setTool(undefined);
        setProposal(undefined);
        inertia.current?.kill();
      }
    }, { rootMargin: "540px 0px 3200px" });
    observer.observe(node);
    let inViewport = false;
    let exposed = true;
    const visibility = new IntersectionObserver(([entry]) => {
      inViewport = entry.isIntersecting;
      setInView(inViewport && exposed);
    });
    visibility.observe(view);
    const fit = () => {
      const fits = studio.offsetHeight <= window.innerHeight + 1;
      if (node.hasAttribute("data-room-fits") === fits) return;
      node.toggleAttribute("data-room-fits", fits);
      requestScrollRefresh();
    };
    const resize = new ResizeObserver(fit);
    resize.observe(studio);
    fit();
    const stopCurtain = observeAtelierCurtain(node, studio, view, (next) => {
      exposed = next;
      setInView(inViewport && exposed);
    });
    return () => {
      stopCurtain?.();
      inertia.current?.kill();
      observer.disconnect();
      visibility.disconnect();
      resize.disconnect();
      preference.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  // The second WebGL context can block the main thread on first use. Load
  // the assets early, then wait for a pause in scrolling to create it. Keep
  // the demand-driven canvas for repeat visits. Only rotate in the viewport.
  useEffect(() => {
    if (!near || warmed || !canRender || !selection) return;
    let timer: number;
    const warm = () => setWarmed(true);
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(warm, 140);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", schedule);
    };
  }, [near, warmed, canRender, selection]);

  useEffect(() => {
    if (!near || forms) return;
    const abort = new AbortController();
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(2000)]);
    void Promise.allSettled(atelierForms.map((form) => readAtelierForm(form, signal))).then(async (results) => {
      if (abort.signal.aborted) return;
      const published = results.flatMap((entry) => entry.status === "fulfilled" && entry.value ? [entry.value] : []);
      const available = published.length ? published : await illustrationForms(abort.signal);
      if (abort.signal.aborted) return;
      setForms(available);
      const offers = atelierConcepts.flatMap((concept) => {
        const base = realizeConcept(concept, available);
        return base ? [{ concept, base }] : [];
      });
      const stored = restoreAtelierSelection(available);
      const opening = stored
        ? offers.find(({ concept }) => concept.key === stored.concept && concept.form === stored.selection.form.slug)
        : offers[0];
      const form = available[0];
      const fallback: AtelierSelection | undefined = form && { form, finish: form.finishes[0], stones: [], package: "NONE" };
      const first = stored?.selection ?? opening?.base ?? fallback;
      setSelection(first);
      setConceptKey(opening?.concept.key);
      const invitation = offers.find(({ concept, base }) =>
        concept.key !== opening?.concept.key && base.form.templateId !== first?.form.templateId)
        ?? offers.find(({ concept }) => concept.key !== opening?.concept.key) ?? offers[0];
      if (invitation) seenPrompts.current.add(invitation.concept.key);
      setDraftKey(invitation?.concept.key);
    });
    return () => abort.abort();
  }, [near, forms]);

  useEffect(() => { if (selection) rememberAtelierSelection(selection, conceptKey); }, [selection, conceptKey]);

  useEffect(() => {
    if (!tool) return;
    const outside = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && !dock.current?.contains(event.target)) {
        setTool(undefined);
        setProposal(undefined);
      }
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setTool(undefined);
      setProposal(undefined);
      if (dock.current?.contains(document.activeElement)) toolRefs.current[tool]?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [tool]);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(themeKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved === "dark" || saved === "light") setTheme(saved);
    } catch { /* Storage is optional. */ }
  }, []);

  function switchTheme(next: Theme) {
    setTheme(next);
    try { sessionStorage.setItem(themeKey, next); } catch { /* Storage is optional. */ }
  }

  useGSAP(() => {
    if (!section.current) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ scrollTrigger: { id: "memora-atelier-entrance", trigger: section.current, start: "top 72%", once: true } })
        .fromTo("[data-atelier-stage], [data-atelier-reveal]", { opacity: .9, y: 6 },
          { opacity: 1, y: 0, duration: .55, ease: "power3.out" });
    });
    return () => media.revert();
  }, { scope: section });

  const mount = Boolean(warmed && canRender && selection && !failed);
  const interactive = mount && ready;
  const offered = forms ? atelierConcepts.flatMap((concept) => {
    const base = realizeConcept(concept, forms);
    return base ? [{ concept, base }] : [];
  }) : [];
  const active = offered.find(({ concept }) => concept.key === conceptKey && concept.form === selection?.form.slug);
  const draft = offered.find(({ concept }) => concept.key === draftKey) ?? offered[0];
  const promptText = draft?.concept.prompt ?? (forms ? "Sample prompts are temporarily unavailable." : "Opening the studio…");

  function apply(next: AtelierSelection) {
    setProposal(undefined);
    setNotice("");
    pending.current = undefined;
    setRequest(undefined);
    setSelection(next);
  }

  function surprise() {
    const choices = offered.filter(({ concept }) => concept.key !== draft?.concept.key);
    const otherIdeas = choices.filter(({ concept }) => concept.key !== conceptKey && concept.key !== request?.concept);
    const differentForms = otherIdeas.filter(({ base }) => base.form.templateId !== selection?.form.templateId &&
      base.form.templateId !== request?.selection.form.templateId);
    const pool = differentForms.length ? differentForms : otherIdeas.length ? otherIdeas : choices;
    const fresh = pool.filter(({ concept }) => !seenPrompts.current.has(concept.key));
    if (!fresh.length) seenPrompts.current.clear();
    const picked = surpriseConcept((fresh.length ? fresh : pool).map(({ concept }) => concept));
    const next = pool.find(({ concept }) => concept === picked);
    if (!next) return;
    seenPrompts.current.add(next.concept.key);
    setTypePrompt(true);
    setDraftKey(next.concept.key);
  }

  function tryIdea(idea?: Idea) {
    if (!idea || pending.current?.concept === idea.concept.key) return;
    setTypePrompt(false);
    setTool(undefined);
    setSeat(undefined);
    setFocus(undefined);
    setNotice("");
    if (idea.concept.key === conceptKey) {
      if (selection) apply(selection);
      return;
    }
    setAutoRotate(false);
    if (mount) {
      const next = { selection: idea.base, concept: idea.concept.key };
      pending.current = next;
      setRequest(next);
      return;
    }
    apply(idea.base);
    setConceptKey(idea.concept.key);
    if (idea.base.package !== "NONE") setFocus({ kind: "engraving", formId: idea.base.form.templateId });
    else faceViewer(.72);
  }

  function chooseFinish(option: AtelierFinish) {
    if (!selection || option.key === selection.finish.key) return;
    const next = reconcileAtelier(selection, selection.form, option);
    if (next.lostStones.length) {
      setProposal({
        selection: next.selection,
        message: `This finish removes ${next.lostStones.map(stoneLabel).join(" and ")} from the ring.`,
        confirm: `Use ${option.short.toLowerCase()}`,
      });
      return;
    }
    apply(next.selection);
  }

  function chooseStone(slotNumber: number, stone?: AtelierStone) {
    if (!selection) return;
    const stones = selection.stones.filter((item) => item.slotNumber !== slotNumber);
    apply({ ...selection, stones: stone ? [...stones, stone].toSorted((a, b) => a.slotNumber - b.slotNumber) : stones });
    if (stone) setFocus({ kind: "stone", slotNumber, formId: selection.form.templateId });
  }

  function chooseEngraving(value: AtelierPackage) {
    if (!selection || value === selection.package) return;
    apply({ ...selection, package: value });
    setFocus(value === "NONE" ? undefined : { kind: "engraving", formId: selection.form.templateId });
  }

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (!interactive || !event.isPrimary || event.button !== 0 || drag.current) return;
    const intent = event.pointerType !== "touch";
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, vx: 0, vy: 0, intent };
    if (intent) {
      setAutoRotate(false);
      inertia.current?.kill();
      orbit.current.dragging = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x, dy = event.clientY - current.y;
    if (!current.intent) {
      // Touch keeps vertical page scroll; only a clearly horizontal gesture turns the ring.
      if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx)) { drag.current = undefined; return; }
      if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      current.intent = true;
      setAutoRotate(false);
      inertia.current?.kill();
      orbit.current.dragging = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const dt = Math.max(8, event.timeStamp - current.time);
    const view = orbit.current;
    current.vx = .0105 * dx / dt;
    current.vy = .0065 * dy / dt;
    current.x = event.clientX;
    current.y = event.clientY;
    current.time = event.timeStamp;
    view.yaw += dx * .0105;
    view.pitch = limitPitch(view.pitch + dy * .0065);
    view.invalidate?.();
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = undefined;
    const view = orbit.current;
    view.dragging = false;
    if (!current.intent || reduced || event.type !== "pointerup" || event.timeStamp - current.time > 95) return;
    // Momentum carries the ring on and decelerates over a long, soft tail.
    const cap = gsap.utils.clamp(-1.1, 1.1);
    settle(view.yaw + cap(current.vx * 140), limitPitch(view.pitch + cap(current.vy * 90)), 1.25);
  }

  function keyboardOrbit(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const view = orbit.current;
    const dx = event.key === "ArrowLeft" ? -.36 : event.key === "ArrowRight" ? .36 : 0;
    const dy = event.key === "ArrowUp" ? -.19 : event.key === "ArrowDown" ? .19 : 0;
    settle(view.yaw + dx, limitPitch(view.pitch + dy), .6);
  }

  const form = selection?.form;
  const finish = selection?.finish;
  const posterForm = form ?? atelierForms[4];
  const poster = atelierPoster(posterForm, finish);
  const positions = selection ? atelierGemstones(selection.form, selection.finish.variantId).filter(({ standard }) => standard.length > 0) : [];
  const stoneMetal = form && !positions.length ? gemstoneFinish(form) : undefined;
  const engravingOptions = form ? atelierPackages.filter((option) => allowsAtelierPackage(form, option)) : [];
  const visibleTools = tools.filter((item) => item === "metal" || (item === "stone"
    ? positions.length > 0 || Boolean(stoneMetal) : engravingOptions.length > 1));
  const activeSeat = positions.find(({ slotNumber }) => slotNumber === seat) ?? positions[0];
  const selectedStone = activeSeat && selection?.stones.find(({ slotNumber }) => slotNumber === activeSeat.slotNumber);
  const alloy = `metal-${finish?.key ?? "yellow"}`;
  const selectedMark = selection?.package ?? "NONE";
  const status = request ? `Opening ${request.selection.form.title}…` : notice ||
    (failed || (near && !canRender) ? "Still preview. Rotate and inspect your design in Ring Studio." : "");

  function trayContent(item: Tool): ReactNode {
    if (!selection || !form || !finish) return null;
    if (proposal && item === tool) return (
      <div className={styles.confirmation}>
        <p>{proposal.message}</p>
        <div>
          <button type="button" onClick={() => apply(proposal.selection)}>{proposal.confirm}</button>
          <button type="button" onClick={() => setProposal(undefined)}>Keep</button>
        </div>
      </div>
    );
    if (item === "metal") return <div className={styles.options}>
      {form.finishes.map((option) => (
        <button key={option.key} type="button" className={styles.option} data-metal={option.key}
          aria-pressed={finish.key === option.key} aria-label={option.name} onClick={() => chooseFinish(option)}>
          <span className={styles.optionSample}><SurfaceSample asset={`metal-${option.key}`} /></span>
          <span>{option.name.replace(/\s+18K$/i, "")}</span>
        </button>
      ))}
    </div>;
    if (item === "stone") return activeSeat ? <>
      {positions.length > 1 && <div className={styles.seats} role="group" aria-label="Gemstone seat">
        {positions.map(({ slotNumber }) => (
          <button key={slotNumber} type="button" aria-pressed={activeSeat.slotNumber === slotNumber} onClick={() => {
            setSeat(slotNumber);
            setFocus({ kind: "stone", slotNumber, formId: selection.form.templateId });
          }}>Seat {slotNumber}</button>
        ))}
      </div>}
      <div className={styles.options} role="group" aria-label={`Seat ${activeSeat.slotNumber}`}>
        {!activeSeat.required && <button type="button" className={styles.option} aria-label="No stone" aria-pressed={!selectedStone}
          onClick={() => chooseStone(activeSeat.slotNumber)}>
          <span className={styles.optionSample}><StoneSample /></span><span>None</span>
        </button>}
        {activeSeat.standard.map((stone) => (
          <button key={stone.optionId} type="button" className={styles.option} aria-label={stone.name}
            aria-pressed={selectedStone?.optionId === stone.optionId} onClick={() => chooseStone(activeSeat.slotNumber, stone)}>
            <span className={styles.optionSample}><StoneSample stone={stone} /></span><span>{stoneName(stone)}</span>
          </button>
        ))}
      </div>
    </> : stoneMetal && <button type="button" className={styles.switchMetal} onClick={() => chooseFinish(stoneMetal)}>
      View stones in {stoneMetal.short.toLowerCase()}
    </button>;

    return <>
      <div className={styles.options}>
        {engravingOptions.map((option) => (
          <button key={option} type="button" className={styles.option} aria-pressed={selection.package === option}
            data-package={option} onClick={() => chooseEngraving(option)}>
            <span className={styles.optionSample}><SurfaceSample asset={markAsset[option]} /></span>
            <span>{atelierPackageLabel[option]}</span>
          </button>
        ))}
      </div>
      {selection.package !== "NONE" && <p className={styles.sampleNote}>Sample engraving</p>}
    </>;
  }

  return (
    <section className={styles.atelier} id="atelier" tabIndex={-1} ref={section} aria-labelledby="atelier-title"
      data-theme={theme} data-atelier data-atelier-live={interactive || undefined} data-atelier-finish={finish?.key}
      data-atelier-form={form?.slug} data-atelier-concept={active?.concept.key}>
      <div className={styles.room} ref={room}>
        <header className={styles.heading} data-atelier-reveal>
          <p className={styles.eyebrow}>The Creative Atelier</p>
          <h2 id="atelier-title" className={styles.title}>Designed <em>around you.</em></h2>
          <p className={styles.lead}>Explore a sample design, then try its available metals, stones and engravings in 3D.</p>
          <div className={styles.entryActions}>
            <StorefrontLink href={selection ? studioHref(selection) : `/design/${posterForm.templateId}`} className={styles.cta} data-atelier-cta prefetch={false}>
              Customize this design
            </StorefrontLink>
            <DesignFromScratchLink className={styles.originalLink}>Design an original ring</DesignFromScratchLink>
          </div>
        </header>

        <div className={styles.lighting} role="group" aria-label="Studio lighting">
          <button type="button" aria-pressed={theme === "light"} aria-label="Daylight" title="Daylight" onClick={() => switchTheme("light")}>
            <span><Sun size={16} strokeWidth={1.55} aria-hidden /></span><span className={styles.lightLabel}>Daylight</span>
          </button>
          <button type="button" aria-pressed={theme === "dark"} aria-label="Midnight" title="Midnight" onClick={() => switchTheme("dark")}>
            <span><Moon size={15} strokeWidth={1.55} aria-hidden /></span><span className={styles.lightLabel}>Midnight</span>
          </button>
        </div>

        <div className={styles.stage} data-atelier-stage>
          <div className={styles.sculpture} ref={sculpture} data-atelier-sculpture onPointerDown={beginDrag} onPointerMove={moveDrag}
            onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
            <Image key={poster} src={failedPoster === poster ? posterForm.poster : poster}
              alt={interactive ? "" : `Memora ${posterForm.title}`} fill sizes="(max-width: 1099px) 96vw, 54vw"
              loading="eager" fetchPriority="low" className={styles.poster} onError={() => setFailedPoster(poster)} />
            {mount && selection && <RingCanvasErrorBoundary fallback={null} onError={onContextLoss}>
              <div className={styles.live} role="img" aria-hidden={!interactive} aria-label={`3D Memora ${form?.title}, ${finish?.name}`}>
                <Sculpture selection={selection} requested={request?.selection} orbit={orbit} reduced={reduced} theme={theme}
                  autoRotate={interactive && inView && autoRotate && !request}
                  focus={focus} onAim={settle} onReady={onReady} onModelError={onModelError} onContextLoss={onContextLoss}
                  onDetail={setNotice} onInvalidate={onInvalidate} />
              </div>
            </RingCanvasErrorBoundary>}
          </div>
          <div className={styles.stageMeta}>
            <p className={styles.plaqueName} key={active?.concept.key ?? posterForm.slug}>
              <span className="sr-only">Showing </span>{active?.concept.name ?? posterForm.title}
            </p>
            <div className={styles.orbitControls} data-visible={interactive}>
              <div className={styles.orbitHint} role="group" tabIndex={interactive ? 0 : -1}
                aria-label="Ring rotation. Use the arrow keys to turn the ring." onKeyDown={keyboardOrbit}>
                <Rotate3D size={15} strokeWidth={1.5} aria-hidden /> Drag 360°
              </div>
              <button type="button" className={styles.spin} aria-pressed={autoRotate} disabled={Boolean(request)} onClick={() => {
                inertia.current?.kill();
                setAutoRotate((active) => !active);
              }}>
                {autoRotate ? <Pause size={13} strokeWidth={1.65} aria-hidden /> : <Play size={13} strokeWidth={1.65} aria-hidden />}
                Auto rotate
              </button>
              <button type="button" className={styles.reset} onClick={() => faceViewer()}>
                <RotateCcw size={13} strokeWidth={1.6} aria-hidden /> Reset view
              </button>
            </div>
          </div>
        </div>

        <div className={styles.dock} ref={dock} role="group" aria-label="Customize the ring">
          {visibleTools.map((item) => {
            const open = tool === item;
            const trayId = `${baseId}-${item}`;
            return (
              <div className={styles.toolGroup} key={item} data-tool={item} data-open={open}
                onPointerEnter={(event) => {
                  if (event.pointerType === "touch" || !window.matchMedia(dockHover).matches || !selection || request) return;
                  hoveredTool.current = item;
                  if (open) return;
                  if (document.activeElement?.closest("[data-atelier-tray]") && tool) {
                    toolRefs.current[tool]?.focus({ preventScroll: true });
                  }
                  setTool(item);
                  setProposal(undefined);
                }}
                onPointerLeave={(event) => {
                  if (event.pointerType === "touch" || hoveredTool.current !== item) return;
                  hoveredTool.current = undefined;
                  if (!open || event.currentTarget.contains(document.activeElement)) return;
                  setTool(undefined);
                  setProposal(undefined);
                }}
                onBlur={(event) => {
                  if (!open || hoveredTool.current === item || event.currentTarget.contains(event.relatedTarget)) return;
                  setTool(undefined);
                  setProposal(undefined);
                }}>
                <button className={styles.tool} type="button" disabled={!selection || Boolean(request)}
                  aria-expanded={open} aria-controls={trayId}
                  aria-description={item === "engraving" ? `Current engraving: ${atelierPackageLabel[selectedMark]}` : undefined}
                  ref={(node) => { toolRefs.current[item] = node; }}
                  onClick={(event) => {
                    const close = open && (event.detail === 0 || hoveredTool.current !== item);
                    setTool(close ? undefined : item);
                    setProposal(undefined);
                  }}>
                  <span className={styles.toolSample}>
                    {item === "metal" && <SurfaceSample asset={alloy} />}
                    {item === "stone" && <StoneSample stone={selectedStone} />}
                    {item === "engraving" && <SurfaceSample asset={markAsset[selectedMark]} />}
                  </span>
                  <span>{toolLabel[item]}</span>
                </button>
                <div className={styles.tray} id={trayId} role="group" aria-label={`${toolLabel[item]} options`}
                  data-atelier-tray inert={!open || Boolean(request)}>
                  {trayContent(item)}
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.footer} data-atelier-reveal>
          {draft && offered.length > 1 && <span className={styles.counter} aria-label={`Prompt ${offered.indexOf(draft) + 1} of ${offered.length}`}>
            {String(offered.indexOf(draft) + 1).padStart(2, "0")} / {String(offered.length).padStart(2, "0")}
          </span>}
          <div className={styles.composer} role="group" aria-label="Sample design prompt">

            <div className={styles.composerText}>
              <span className={styles.composerLabel}>Sample design prompt</span>
              <div className={styles.prompt}>
                <span className="sr-only" aria-live="polite" aria-atomic="true">{promptText}</span>
                <PromptLine key={draft?.concept.key ?? "waiting"} text={promptText} animate={Boolean(draft && typePrompt)} reduced={reduced} />
              </div>
            </div>
            <button type="button" className={styles.shuffle} onClick={surprise} disabled={offered.length < 2}
              aria-label="Shuffle sample prompt" title="Shuffle sample prompt">
              <Shuffle size={19} strokeWidth={1.6} aria-hidden />
            </button>
            <button type="button" className={styles.submit} onClick={() => tryIdea(draft)}
              disabled={!draft || request?.concept === draft.concept.key} aria-busy={Boolean(request) || undefined}
              aria-label="Show this concept" title="Show this concept" data-atelier-try>
              <ArrowUp size={23} strokeWidth={1.65} aria-hidden />
            </button>
          </div>
          <p className={styles.note} role="status">{status || "Shuffle for another prompt. Show it to switch designs."}</p>
        </div>
      </div>
    </section>
  );
}
