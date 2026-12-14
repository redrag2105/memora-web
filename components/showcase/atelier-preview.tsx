"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, AudioWaveform, Ban, Fingerprint, Moon, RotateCcw, Rotate3D, Shuffle, Sparkles, Sun } from "lucide-react";
import {
  useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode,
} from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { gemstoneSwatchColor } from "@/lib/catalog/gemstone-preview";
import { reducedMotionQuery } from "@/lib/motion";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { RingCanvasErrorBoundary } from "./ring-canvas-error-boundary";
import { atelierConcepts, realizeConcept, stoneLabel, surpriseConcept, type AtelierConcept } from "./atelier-concepts";
import {
  allowsAtelierPackage, atelierForms, atelierGemstones, atelierPackageLabel, atelierPackages, atelierPoster, gemstoneFinish,
  readAtelierForm, reconcileAtelier, rememberAtelierSelection, restoreAtelierSelection,
  type AtelierFinish, type AtelierForm, type AtelierPackage, type AtelierSelection, type AtelierStone,
} from "./atelier-materials";
import type { AtelierOrbit } from "./atelier-sculpture";
import styles from "./atelier-preview.module.css";

const Sculpture = dynamic(() => import("./atelier-sculpture"), { ssr: false });
const limitPitch = gsap.utils.clamp(-.64, .64);
const fullTurn = 2 * Math.PI;
const tabs = ["metal", "gemstone", "engraving"] as const;
type Tab = typeof tabs[number];
const tabLabel: Record<Tab, string> = { metal: "Metal", gemstone: "Gemstone", engraving: "Engraving" };
const engravingIcon: Record<AtelierPackage, ReactNode> = {
  NONE: <Ban size={19} strokeWidth={1.4} aria-hidden />,
  FINGERPRINT: <Fingerprint size={21} strokeWidth={1.4} aria-hidden />,
  SOUNDWAVE: <AudioWaveform size={21} strokeWidth={1.4} aria-hidden />,
};

const stoneName = (stone: Pick<AtelierStone, "name">) => stoneLabel(stone).replace("Lab-Grown Diamond", "Lab diamond").replace("Blue Sapphire", "Sapphire");
const themeKey = "memora.atelier.theme";
type Theme = "light" | "dark";

type Drag = { id: number; x: number; y: number; time: number; vx: number; vy: number; intent: boolean };
type Proposal = { selection: AtelierSelection; message: string; confirm: string };
type Offer = { concept: AtelierConcept; base: AtelierSelection };

const stoneKey = (stones: AtelierStone[]) => stones.map(({ slotNumber, name }) => `${slotNumber}:${name}`).toSorted().join();
const sameDesign = (a: AtelierSelection, b: AtelierSelection) => a.form.templateId === b.form.templateId &&
  a.finish.key === b.finish.key && a.package === b.package && stoneKey(a.stones) === stoneKey(b.stones);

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
    <g transform={oval ? "translate(20 20) scale(.8 1) translate(-20 -20)" : undefined}>
      <circle cx="20" cy="20" r="17" fill={color} />
      <circle cx="20" cy="20" r="17" fill={`url(#${id}-depth)`} />
      <polygon points={table} fill="#ffffff" fillOpacity=".18" stroke="#33465a" strokeOpacity=".32" strokeWidth=".7" />
      <path d={facets} fill="none" stroke="#33465a" strokeOpacity=".3" strokeWidth=".7" strokeLinejoin="round" />
      <path d={facets} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".45" strokeLinejoin="round" />
      <circle cx="20" cy="20" r="17" fill={`url(#${id}-light)`} />
      <circle cx="20" cy="20" r="16.7" fill="none" stroke="#0b1928" strokeOpacity=".18" strokeWidth=".6" />
    </g>
  </svg>;
}

export function AtelierPreview() {
  const section = useRef<HTMLElement>(null);
  const orbit = useRef<AtelierOrbit>({ yaw: 0, pitch: 0, dragging: false });
  const drag = useRef<Drag | undefined>(undefined);
  const inertia = useRef<gsap.core.Tween | undefined>(undefined);
  const pendingForm = useRef<AtelierSelection | undefined>(undefined);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [near, setNear] = useState(false);
  const [canRender, setCanRender] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [forms, setForms] = useState<AtelierForm[]>();
  const [selection, setSelection] = useState<AtelierSelection>();
  const [requested, setRequested] = useState<AtelierSelection>();
  const [conceptKey, setConceptKey] = useState<string>();
  const [draftKey, setDraftKey] = useState<string>();
  const [tab, setTab] = useState<Tab>("metal");
  const [seat, setSeat] = useState<number>();
  const [proposal, setProposal] = useState<Proposal>();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [failedPoster, setFailedPoster] = useState<string>();
  const [theme, setTheme] = useState<Theme>("light");
  const baseId = useId();
  const onInvalidate = useCallback((invalidate?: () => void) => { orbit.current.invalidate = invalidate; }, []);

  const onReady = useCallback((formId: string) => {
    const next = pendingForm.current;
    if (next?.form.templateId === formId) {
      setSelection(next);
      pendingForm.current = undefined;
      setRequested(undefined);
    }
    setReady(true);
  }, []);
  const onModelError = useCallback((formId: string) => {
    const next = pendingForm.current;
    if (next?.form.templateId === formId) {
      pendingForm.current = undefined;
      setRequested(undefined);
      setNotice(`The ${next.form.title} could not be loaded. The current ring stays on display.`);
    } else {
      setFailed(true);
      setReady(false);
    }
  }, []);
  const onContextLoss = useCallback(() => {
    pendingForm.current = undefined;
    setRequested(undefined);
    setFailed(true);
    setReady(false);
  }, []);

  useEffect(() => {
    const node = section.current;
    if (!node) return;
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
        setReady(false);
        inertia.current?.kill();
      }
    }, { rootMargin: "280px 0px" });
    observer.observe(node);
    return () => {
      inertia.current?.kill();
      observer.disconnect();
      preference.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    if (!near || forms) return;
    const abort = new AbortController();
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(10500)]);
    void Promise.allSettled(atelierForms.map((form) => readAtelierForm(form, signal))).then((results) => {
      if (abort.signal.aborted) return;
      const available = results.flatMap((entry) => entry.status === "fulfilled" && entry.value ? [entry.value] : []);
      setForms(available);
      const offers = atelierConcepts.flatMap((concept) => {
        const base = realizeConcept(concept, available);
        return base ? [{ concept, base }] : [];
      });
      const memory = restoreAtelierSelection(available);
      const opening = memory
        ? offers.find(({ concept }) => concept.key === memory.concept && concept.form === memory.selection.form.slug)
        : offers[0];
      const form = available[0];
      const fallback: AtelierSelection | undefined = form && { form, finish: form.finishes[0], stones: [], package: "NONE" };
      setSelection(memory?.selection ?? opening?.base ?? fallback);
      setConceptKey(opening?.concept.key);
      setDraftKey(opening?.concept.key ?? offers[0]?.concept.key);
    });
    return () => abort.abort();
  }, [near, forms]);

  useEffect(() => { if (selection) rememberAtelierSelection(selection, conceptKey); }, [selection, conceptKey]);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(themeKey);
      // Read once after hydration so the server and first client render agree.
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
      gsap.timeline({ scrollTrigger: { id: "memora-atelier-entrance", trigger: section.current, start: "top 78%", once: true } })
        .fromTo("[data-atelier-stage]", { opacity: .6, y: 14 }, { opacity: 1, y: 0, duration: .9, ease: "power3.out" })
        .fromTo("[data-atelier-reveal]", { opacity: .7, y: 10 }, { opacity: 1, y: 0, duration: .8, ease: "power3.out" }, .12);
    });
    return () => media.revert();
  }, { scope: section });

  const mount = Boolean(near && canRender && selection && !failed);
  const interactive = mount && ready;

  function apply(next: AtelierSelection) {
    setProposal(undefined);
    setNotice("");
    if (mount && selection?.form.templateId !== next.form.templateId) {
      pendingForm.current = next;
      setRequested(next);
      return;
    }
    pendingForm.current = undefined;
    setRequested(undefined);
    setSelection(next);
  }

  function settle(yaw: number, pitch: number, duration: number) {
    inertia.current?.kill();
    const view = orbit.current;
    if (reduced) {
      view.yaw = yaw;
      view.pitch = pitch;
      view.invalidate?.();
      return;
    }
    inertia.current = gsap.to(view, { yaw, pitch, duration, ease: "power3.out", onUpdate: () => view.invalidate?.() });
  }

  const faceViewer = (duration = .85) => settle(Math.round(orbit.current.yaw / fullTurn) * fullTurn, 0, duration);

  const offered: Offer[] = forms ? atelierConcepts.flatMap((concept) => {
    const base = realizeConcept(concept, forms);
    return base ? [{ concept, base }] : [];
  }) : [];
  const shown = requested ?? selection;
  const active = offered.find(({ concept }) => concept.key === conceptKey && concept.form === shown?.form.slug);
  const draft = offered.find(({ concept }) => concept.key === draftKey) ?? offered[0];
  const draftOnDisplay = Boolean(draft && selection && !requested && active?.concept.key === draft.concept.key && sameDesign(draft.base, selection));
  const refined = Boolean(active && selection && !requested && !sameDesign(active.base, selection));

  function surprise() {
    const next = surpriseConcept(offered.map(({ concept }) => concept), draft?.concept.key);
    if (next) setDraftKey(next.key);
  }

  function tryIdea() {
    if (!draft) return;
    setConceptKey(draft.concept.key);
    setSeat(undefined);
    apply(draft.base);
    faceViewer(1.1);
  }

  function chooseFinish(option: AtelierFinish) {
    if (!selection || option.key === selection.finish.key) return;
    const next = reconcileAtelier(selection, selection.form, option);
    if (next.lostStones.length) {
      setProposal({
        selection: next.selection,
        message: `${option.short} has no gemstone seats on this ring, so ${next.lostStones.map(stoneLabel).join(" and ")} would be removed.`,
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
  }

  function chooseEngraving(value: AtelierPackage) {
    if (!selection || value === selection.package) return;
    apply({ ...selection, package: value });
    if (value !== "NONE") faceViewer();
  }

  function moveTab(event: KeyboardEvent<HTMLDivElement>, visible: Tab[]) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const index = visible.indexOf(tab);
    const next = event.key === "Home" ? 0 : event.key === "End" ? visible.length - 1 : (index + step + visible.length) % visible.length;
    setTab(visible[next]);
    setProposal(undefined);
    tabRefs.current[tabs.indexOf(visible[next])]?.focus();
  }

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (!interactive || !event.isPrimary || event.button !== 0 || drag.current) return;
    const intent = event.pointerType !== "touch";
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, vx: 0, vy: 0, intent };
    if (intent) {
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
  const poster = atelierPoster(form, finish);
  const positions = selection ? atelierGemstones(selection.form, selection.finish.variantId).filter(({ standard }) => standard.length > 0) : [];
  const stoneMetal = form && positions.length === 0 ? gemstoneFinish(form) : undefined;
  const hasSeats = Boolean(positions.length || stoneMetal);
  const engravings = form ? atelierPackages.filter((value) => allowsAtelierPackage(form, value)) : [];
  const visibleTabs = tabs.filter((item) => (item !== "gemstone" || hasSeats) && (item !== "engraving" || engravings.length > 1));
  const currentTab = visibleTabs.includes(tab) ? tab : "metal";
  const activeSeat = positions.find(({ slotNumber }) => slotNumber === seat) ?? positions[0];
  const ctaHref = form && finish ? `/design/${form.templateId}?variant=${finish.variantId}` : "/collection";
  const plaque = requested ? offered.find(({ concept }) => concept.key === conceptKey) : active;
  const panelId = `${baseId}-panel`;

  let panel: ReactNode = null;
  if (selection && form && finish) {
    if (currentTab === "metal") panel = <div className={styles.options}>
      {form.finishes.map((option) => <button key={option.key} type="button" className={styles.option} aria-pressed={finish.key === option.key}
        aria-label={option.name} data-metal={option.key} onClick={() => chooseFinish(option)}>
        <i className={styles.alloy} style={{ "--alloy": option.swatch } as CSSProperties} aria-hidden />
        <span>{option.short.replace(" gold", "")}</span>
      </button>)}
    </div>;
    if (currentTab === "gemstone") panel = activeSeat ? <>
      {positions.length > 1 && <div className={styles.seats} role="group" aria-label="Gemstone seat">
        {positions.map(({ slotNumber }) => <button key={slotNumber} type="button" aria-pressed={activeSeat.slotNumber === slotNumber}
          onClick={() => setSeat(slotNumber)}>Seat {slotNumber}</button>)}
      </div>}
      <div className={styles.options} role="group" aria-label={`Seat ${activeSeat.slotNumber}`} key={activeSeat.slotNumber}>
        {!activeSeat.required && <button type="button" className={styles.option} aria-label="No stone"
          aria-pressed={!selection.stones.some(({ slotNumber }) => slotNumber === activeSeat.slotNumber)}
          onClick={() => chooseStone(activeSeat.slotNumber)}><i className={styles.noStone} aria-hidden /><span>None</span></button>}
        {activeSeat.standard.map((stone) => <button key={stone.optionId} type="button" className={styles.option} aria-label={stone.name}
          aria-pressed={selection.stones.some(({ slotNumber, optionId }) => slotNumber === activeSeat.slotNumber && optionId === stone.optionId)}
          data-stone={stoneLabel(stone)} onClick={() => chooseStone(activeSeat.slotNumber, stone)}>
          <GemGlyph color={gemstoneSwatchColor(stone.color) ?? "#c9d4df"} oval={/oval/i.test(stone.name)} />
          <span>{stoneName(stone)}</span>
        </button>)}
      </div>
    </> : stoneMetal && <button type="button" className={styles.switchMetal} onClick={() => chooseFinish(stoneMetal)}>
      Stones are set in {stoneMetal.short.toLowerCase()} <ArrowRight size={14} aria-hidden />
    </button>;
    if (currentTab === "engraving") panel = <div className={styles.options}>
      {engravings.map((value) => <button key={value} type="button" className={styles.option} aria-pressed={selection.package === value}
        data-package={value} onClick={() => chooseEngraving(value)}>
        <i className={styles.mark} aria-hidden>{engravingIcon[value]}</i><span>{atelierPackageLabel[value]}</span>
      </button>)}
    </div>;
  }
  const engravingNote = selection?.package === "FINGERPRINT" ? "Sample print. Yours is captured in store."
    : selection?.package === "SOUNDWAVE" ? "Sample wave. Yours is added after payment." : "";

  return <section className={styles.atelier} id="atelier" tabIndex={-1} ref={section} aria-labelledby="atelier-title"
    data-theme={theme} data-atelier data-atelier-live={interactive || undefined} data-atelier-finish={finish?.key}
    data-atelier-form={form?.slug} data-atelier-concept={active?.concept.key}>
    <div className={styles.room}>
      <div className={styles.stage} data-atelier-stage data-dimmed={requested ? true : undefined}>
        <div className={styles.sculpture} data-atelier-sculpture onPointerDown={beginDrag} onPointerMove={moveDrag}
          onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
          <Image key={poster} src={failedPoster === poster ? form?.poster ?? atelierForms[0].poster : poster}
            alt={interactive ? "" : `Memora ${form?.title ?? "Signet"}`} fill sizes="(max-width: 980px) 95vw, 58vw"
            className={styles.poster} onError={() => setFailedPoster(poster)} />
          {mount && selection && <RingCanvasErrorBoundary fallback={null} onError={onContextLoss}>
            <div className={styles.live} role="img" aria-hidden={!interactive} aria-label={`3D Memora ${form?.title}, ${finish?.name}`}>
              <Sculpture selection={selection} requested={requested} orbit={orbit} reduced={reduced} theme={theme}
                onReady={onReady} onModelError={onModelError} onContextLoss={onContextLoss} onDetail={setNotice} onInvalidate={onInvalidate} />
            </div>
          </RingCanvasErrorBoundary>}
        </div>
        {plaque && <div className={styles.plaque} key={plaque.concept.key}>
          <p className={styles.plaqueName}>{plaque.concept.name}</p>
          <p className={styles.plaqueMeta}>{plaque.base.form.title}{refined ? " · Edited" : ""}</p>
        </div>}
        {interactive && <div className={styles.orbitControls}>
          <div className={styles.orbitHint} role="group" tabIndex={0} aria-label="Ring rotation. Use the arrow keys to turn the ring." onKeyDown={keyboardOrbit}>
            <Rotate3D size={16} strokeWidth={1.5} aria-hidden /> <span>Drag to rotate</span>
          </div>
          <button type="button" className={styles.reset} aria-label="Reset view" title="Reset view" onClick={() => faceViewer(.9)}>
            <RotateCcw size={14} strokeWidth={1.6} aria-hidden />
          </button>
        </div>}
      </div>

      <div className={styles.panelColumn}>
        <header className={styles.heading} data-atelier-reveal>
          <div className={styles.badgeRow}>
            <p className={styles.badge}><i aria-hidden /> Mini Studio <span>Try it</span></p>
            <div className={styles.themes} role="group" aria-label="Studio lighting" style={{ "--index": theme === "dark" ? 1 : 0 } as CSSProperties}>
              <button type="button" aria-pressed={theme === "light"} aria-label="Daylight studio" title="Daylight" onClick={() => switchTheme("light")}>
                <Sun size={15} strokeWidth={1.7} aria-hidden />
              </button>
              <button type="button" aria-pressed={theme === "dark"} aria-label="Night studio" title="Night" onClick={() => switchTheme("dark")}>
                <Moon size={14} strokeWidth={1.7} aria-hidden />
              </button>
              <span className={styles.themeThumb} aria-hidden />
            </div>
          </div>
          <h2 id="atelier-title" className={styles.title}>Designed <em>around you.</em></h2>
        </header>

        <div className={styles.composer} data-atelier-reveal>
          <div className={styles.composerHead}>
            <span className={styles.composerLabel}><Sparkles size={14} strokeWidth={1.7} aria-hidden /> Try a sample prompt</span>
            {offered.length > 1 && <div className={styles.dots} role="group" aria-label="Sample prompts">
              {offered.map(({ concept }, index) => <button key={concept.key} type="button" aria-pressed={draft?.concept.key === concept.key}
                aria-label={`Prompt ${index + 1}: ${concept.name}`} title={concept.name} onClick={() => setDraftKey(concept.key)} />)}
            </div>}
          </div>
          <p className={styles.prompt} aria-live="polite" key={draft?.concept.key ?? "waiting"}>
            {draft ? draft.concept.prompt : forms ? "Sample prompts return when the catalog is available." : "Opening the studio…"}
          </p>
          <div className={styles.composerActions}>
            <button type="button" className={styles.surprise} onClick={surprise} disabled={offered.length < 2}>
              <Shuffle size={15} strokeWidth={1.7} aria-hidden /> Surprise me
            </button>
            <button type="button" className={styles.tryIdea} onClick={tryIdea} disabled={!draft || draftOnDisplay}
              aria-busy={Boolean(requested) || undefined} data-atelier-try>
              {draftOnDisplay ? "On display" : "Try this idea"} <ArrowRight size={16} strokeWidth={1.8} aria-hidden />
            </button>
          </div>
        </div>

        <div className={styles.dock} data-atelier-reveal>
          {selection && form && finish ? <>
            <div className={styles.tabs} role="tablist" aria-label="Customize" onKeyDown={(event) => moveTab(event, visibleTabs)}
              style={{ "--count": visibleTabs.length, "--index": visibleTabs.indexOf(currentTab) } as CSSProperties}>
              {visibleTabs.map((item) => <button key={item} type="button" role="tab" id={`${baseId}-${item}`}
                ref={(node) => { tabRefs.current[tabs.indexOf(item)] = node; }} aria-selected={currentTab === item} aria-controls={panelId}
                tabIndex={currentTab === item ? 0 : -1} onClick={() => { setTab(item); setProposal(undefined); }}>{tabLabel[item]}</button>)}
              <span className={styles.indicator} aria-hidden />
            </div>
            <div className={styles.panel} role="tabpanel" id={panelId} aria-labelledby={`${baseId}-${currentTab}`}
              aria-busy={Boolean(requested) || undefined}>
              <div className={styles.panelBody} key={`${currentTab}-${form.slug}`}>{panel}</div>
              {proposal ? <div className={styles.confirmation} role="group" aria-label="Confirm change">
                <p>{proposal.message}</p>
                <div>
                  <button type="button" onClick={() => apply(proposal.selection)}>{proposal.confirm}</button>
                  <button type="button" onClick={() => setProposal(undefined)}>Keep</button>
                </div>
              </div> : currentTab === "engraving" && engravingNote && <p className={styles.note}>{engravingNote}</p>}
            </div>
          </> : <p className={styles.status}>{forms ? "The design catalog is unavailable." : "Opening the studio…"}</p>}
          <div className={styles.status} role="status">
            {requested ? `Bringing in the ${requested.form.title}…` : notice || (failed || (near && !canRender) ? "Still preview. Rotation needs WebGL." : "")}
          </div>
        </div>

        <div className={styles.close} data-atelier-reveal>
          <StorefrontLink href={ctaHref} className={styles.cta} data-atelier-cta prefetch={false}>
            Design your ring <ArrowUpRight size={18} strokeWidth={1.7} aria-hidden />
          </StorefrontLink>
          {form && <p className={styles.handoff}>Stone and engraving are confirmed in Studio.</p>}
        </div>
      </div>
    </div>
  </section>;
}
