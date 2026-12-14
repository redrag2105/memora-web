"use client";

import { Component, lazy, Suspense, useCallback, useRef, useState, type ReactNode } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap-setup";
import { homeScrollProfile } from "@/lib/motion";
import { assemblyBeats, assemblyNotes, assemblyPhase, assemblyPhases, sampleAssemblyPose, showroomRevealProgress, showroomRevealStart, weightedGlide, type AssemblyNote } from "./assembly-score";
import type { AssemblyModels } from "./assembly-models";
import type { AssemblyFrame, ScreenFootprint } from "./assembly-stage";
import styles from "./assembly.module.css";

const loadStage = () => import("./assembly-stage");
const Stage = lazy(loadStage);
const unit = gsap.utils.clamp(0, 1);
const smooth = (value: number) => {
  const t = unit(value);
  return t * t * (3 - 2 * t);
};

function clearsProduct({ x, y }: { x: number; y: number }, object: ScreenFootprint, width: number, height: number, gap: number) {
  return x + width + gap <= object.left || x - gap >= object.right ||
    y + height + gap <= object.top || y - gap >= object.bottom;
}

function notePosition(note: AssemblyNote, object: ScreenFootprint, companion: ScreenFootprint | undefined,
  width: number, height: number, noteWidth: number, noteHeight: number): { x: number; y: number } | undefined {
  const narrow = width <= 720;
  const inset = narrow ? 24 : gsap.utils.clamp(42, 76, width * .052);
  const right = width - noteWidth - inset;
  const x = note.dock === "right" && !narrow ? right : inset;
  const top = note.id === "blank" ? (narrow ? 224 : 262) : (narrow ? 101 : 124);
  const bottom = height - noteHeight - (narrow ? 64 : 76);
  const middle = gsap.utils.clamp(top, bottom, height * .54 - noteHeight / 2);
  const otherSide = x === inset ? right : inset;
  const edges = [{ x, y: middle }, { x: otherSide, y: middle }];
  const corners = [{ x, y: top }, { x, y: bottom }];
  const alternateCorners = [{ x: otherSide, y: top }, { x: otherSide, y: bottom }];
  const choices = narrow ? [...(note.id === "soundwave" ? corners : [...corners].reverse()), ...alternateCorners, ...edges]
    : note.id === "soundwave" ? [corners[0], ...edges, corners[1], ...alternateCorners] : [...edges, ...corners, ...alternateCorners];
  const fits = ({ x, y }: { x: number; y: number }) => x >= inset && x <= right && y >= top && y <= bottom;
  const available = choices.filter(fits);
  const clears = (position: { x: number; y: number }, gap: number) => clearsProduct(position, object, noteWidth, noteHeight, gap) &&
    (!companion || clearsProduct(position, companion, noteWidth, noteHeight, gap));
  const edgesWithClearance = [x, otherSide].flatMap((left) => [
    { x: left, y: note.id === "blank" ? top : 87 }, { x: left, y: bottom + 14 },
  ]);
  return available.find((position) => clears(position, narrow ? 34 : 48)) ?? available.find((position) => clears(position, 20)) ??
    edgesWithClearance.find((position) => position.x >= inset && position.x <= right && clears(position, 20));
}

class StageBoundary extends Component<{ onFailure: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function AssemblyStoryboard() {
  return (
    <ol className={styles.storyboard} aria-label="The Art of Becoming, illustrated sequence">
      {assemblyPhases.slice(1).map(({ id, title, copy, image, alt }) => (
        <li key={id}>
          {/* The stills already match the stage crop and are served at their authored size. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt={alt} width={960} height={600} loading="lazy" />
          <div><strong className={styles.noteTitle}>{title}</strong><p>{copy}</p></div>
        </li>
      ))}
    </ol>
  );
}

export function AssemblySection() {
  const container = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const annotations = useRef(new Map<AssemblyNote["id"], HTMLDivElement>());
  const frame = useRef<AssemblyFrame>({ progress: 0, scroll: 0 });
  const cancelMotion = useRef<(() => void) | undefined>(undefined);
  const [models, setModels] = useState<AssemblyModels>();
  const [live, setLive] = useState(false);
  const [phase, setPhase] = useState(0);
  const lastPhase = useRef(0);
  const rendererReady = useRef(false);
  const presented = useRef(false);
  const offerLive = useCallback(() => {
    // A late renderer can take over at the matching foundation or after the stage
    // has left the screen. Keep the still sequence through a fast first pass.
    const stageFrame = frame.current;
    const curtain = Number(container.current?.parentElement?.style.getPropertyValue("--curtain-progress") || 0);
    const matchingFoundation = stageFrame.scroll <= assemblyBeats[0].from && (curtain <= .08 || curtain >= .997);
    if (rendererReady.current && !presented.current && (matchingFoundation || stageFrame.scroll >= .99)) {
      presented.current = true;
      setLive(true);
      stageFrame.invalidate?.();
    }
  }, []);
  const ready = useCallback(() => { rendererReady.current = true; offerLive(); }, [offerLive]);
  const failed = useCallback(() => { cancelMotion.current?.(); }, []);
  const onInvalidate = useCallback((invalidate?: () => void) => { frame.current.invalidate = invalidate; }, []);

  useGSAP(() => {
    const surface = container.current;
    const windowStage = stage.current;
    const scene = surface?.parentElement;
    const marker = scene?.querySelector<HTMLElement>("#capabilities");
    if (!surface || !windowStage || !scene || !marker) return;
    if (location.hash && !["#top", "#capabilities"].includes(location.hash)) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference) and (min-height: 690px)", () => {
      const network = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (!window.WebGL2RenderingContext || network?.saveData) return;
      const sharedFrame = frame.current;
      const request = new AbortController();
      let resources: AssemblyModels | undefined;
      let running = true;
      let started = false;
      let deadline = 0;
      let width = 0, height = 0;
      let pulse = 0;
      let shown: HTMLDivElement | undefined;
      const dimensions = new Map<AssemblyNote["id"], { width: number; height: number }>();
      let dock: ReturnType<typeof notePosition>;
      const measure = () => {
        width = windowStage.clientWidth;
        height = windowStage.clientHeight;
        annotations.current.forEach((node, id) => {
          dimensions.set(id, { width: node.offsetWidth, height: node.offsetHeight });
        });
        dock = undefined;
      };
      const hideNote = () => {
        shown?.removeAttribute("data-active");
        shown = undefined;
        dock = undefined;
      };
      sharedFrame.readout = (note, bounds, companion) => {
        if (!note || !bounds || bounds.right < 0 || bounds.left > width || bounds.bottom < 0 || bounds.top > height) {
          hideNote();
          return;
        }
        const node = annotations.current.get(note.id), size = dimensions.get(note.id);
        if (!node || !size) return;
        const entering = shown !== node;
        if (entering) {
          hideNote();
        }
        if (!dock || !clearsProduct(dock, bounds, size.width, size.height, 20) ||
          (companion && !clearsProduct(dock, companion, size.width, size.height, 20))) {
          dock = notePosition(note, bounds, companion, width, height, size.width, size.height);
        }
        if (!dock) {
          hideNote();
          return;
        }
        shown = node;
        node.setAttribute("data-active", "");
        // Mark, title and copy share one amount: the note arrives and leaves as a single block,
        // rising into place and continuing upward as it clears.
        const p = sharedFrame.scroll;
        const enter = weightedGlide((p - note.start) / (note.inBy - note.start));
        const exit = weightedGlide((note.end - p) / (note.end - note.fade));
        node.style.setProperty("--note-amount", String(enter * exit));
        node.style.setProperty("--note-draw", String(enter));
        node.style.setProperty("--note-rise", ((1 - enter) * 30 - (1 - exit) * 18).toFixed(2) + "px");
        const position = `${dock.x}px ${dock.y}px`;
        if (entering) {
          // A note appears at its dock. Only a later change of dock travels.
          node.style.transition = "none";
          node.style.translate = position;
          void node.offsetWidth;
          node.style.removeProperty("transition");
        } else if (node.style.translate !== position) {
          node.style.translate = position;
        }
      };
      const endMarker = scene.querySelector<HTMLElement>("[data-assembly-end]");
      const showroom = scene.parentElement?.querySelector<HTMLElement>("#showroom");
      const sceneTop = () => scene.getBoundingClientRect().top + window.scrollY;
      const start = () => sceneTop() + marker.offsetTop - (scene.hasAttribute("data-curtain-active")
        ? parseFloat(getComputedStyle(marker).scrollMarginTop) : 0);
      const stickyEnd = () => sceneTop() + (endMarker?.offsetTop ?? scene.offsetHeight) - windowStage.offsetHeight;
      const end = () => start() + (stickyEnd() - start()) / showroomRevealProgress;
      scene.setAttribute("data-assembly-active", "");
      const score = { scroll: 0 };
      let raw = 0;
      const paint = () => {
        // The pose follows the weighted score through the release as well; the stage
        // carries its remaining momentum while the Gallery rises over it.
        const phaseScroll = score.scroll;
        const progress = sampleAssemblyPose(phaseScroll);
        const index = assemblyPhase(progress);
        sharedFrame.progress = progress;
        sharedFrame.scroll = phaseScroll;
        surface.style.setProperty("--glacier-amount", String(gsap.utils.clamp(0, 1, (progress - .866) / .134)));
        surface.style.setProperty("--heading-amount", String(1 - weightedGlide((score.scroll - .026) / .064)));
        surface.style.setProperty("--heading-shift", (-56 * weightedGlide(score.scroll / .1)).toFixed(2) + "px");
        surface.style.setProperty("--disclosure-amount", String(1 - smooth((score.scroll - .947) / .041)));
        const reveal = smooth((raw - showroomRevealStart) / (showroomRevealProgress - showroomRevealStart));
        if (showroom) {
          showroom.style.setProperty("--showroom-entry", String(reveal));
          showroom.inert = raw > showroomRevealStart && raw < showroomRevealProgress;
        }
        surface.dataset.assemblyProgress = progress.toFixed(4);
        surface.dataset.assemblyScroll = phaseScroll.toFixed(4);
        if (index !== lastPhase.current) {
          lastPhase.current = index;
          setPhase(index);
        }
        offerLive();
        if (!document.hidden && rendererReady.current) sharedFrame.invalidate?.();
      };
      const timeline = gsap.timeline({
        onUpdate: paint,
        scrollTrigger: {
          id: "memora-art-of-becoming", trigger: scene,
          start, end, scrub: homeScrollProfile().assemblyScrub, invalidateOnRefresh: true,
          onUpdate: ({ progress }) => {
            const crossedRelease = (raw < showroomRevealProgress) !== (progress < showroomRevealProgress);
            raw = progress;
            surface.dataset.assemblyRaw = progress.toFixed(4);
            if (crossedRelease) paint();
          },
          onRefresh: ({ progress }) => { raw = progress; measure(); paint(); },
        },
      });
      timeline.to(score, { scroll: 1, duration: 1, ease: "none" });

      const prepare = () => {
        if (started || !running) return;
        started = true;
        deadline = window.setTimeout(() => cancelMotion.current?.(), 20000);
        const modelsTask = import("./assembly-models").then(({ prepareAssembly }) => prepareAssembly(request.signal));
        void Promise.allSettled([modelsTask, loadStage()]).then(([result, renderer]) => {
          if (result.status === "rejected") throw result.reason;
          if (renderer.status === "rejected") { result.value.dispose(); throw renderer.reason; }
          return result.value;
        }).then((result) => {
          if (!running) { result.dispose(); return; }
          window.clearTimeout(deadline);
          resources = result;
          setModels(result);
        }, (problem: unknown) => {
          if (running) {
            if (process.env.NODE_ENV === "development") console.warn("MEMORA Chapter II preview:", problem instanceof Error ? problem.message : "asset unavailable");
            cancelMotion.current?.();
          }
        });
      };
      const visible = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && (window.scrollY > 16 || document.readyState === "complete")) prepare();
      }, { rootMargin: "0px 0px 180px" });
      visible.observe(windowStage);
      const prime = () => {
        if (windowStage.getBoundingClientRect().top < window.innerHeight + 180) prepare();
      };
      const remeasure = new ResizeObserver(measure);
      remeasure.observe(windowStage);
      annotations.current.forEach((node) => remeasure.observe(node));
      const handoff = new MutationObserver(() => {
        if (scene.dataset.curtainState === "revealed") {
          offerLive();
          sharedFrame.invalidate?.();
        }
      });
      handoff.observe(scene, { attributes: true, attributeFilter: ["data-curtain-state"] });
      window.addEventListener("load", prime);
      window.addEventListener("scroll", prime, { passive: true });
      document.addEventListener("visibilitychange", paint);
      const refresh = requestAnimationFrame(() => {
        if (!running) return;
        ScrollTrigger.refresh();
        measure();
        paint();
      });

      function cleanup() {
        if (!running) return;
        running = false;
        const wasInStage = window.scrollY >= start() && window.scrollY < end();
        const showroomTop = showroom?.getBoundingClientRect().top;
        const wasPastStage = window.scrollY >= end();
        request.abort();
        window.clearTimeout(deadline);
        cancelAnimationFrame(refresh);
        cancelAnimationFrame(pulse);
        visible.disconnect();
        remeasure.disconnect();
        handoff.disconnect();
        window.removeEventListener("load", prime);
        window.removeEventListener("scroll", prime);
        document.removeEventListener("visibilitychange", paint);
        timeline.scrollTrigger?.kill();
        timeline.kill();
        scene?.removeAttribute("data-assembly-active");
        surface?.removeAttribute("data-assembly-progress");
        surface?.removeAttribute("data-assembly-scroll");
        surface?.style.removeProperty("--glacier-amount");
        surface?.style.removeProperty("--heading-amount");
        surface?.style.removeProperty("--heading-shift");
        surface?.style.removeProperty("--disclosure-amount");
        showroom?.style.removeProperty("--showroom-entry");
        if (showroom) showroom.inert = false;
        surface?.removeAttribute("data-assembly-raw");
        hideNote();
        delete sharedFrame.readout;
        lastPhase.current = 0;
        sharedFrame.progress = 0;
        sharedFrame.scroll = 0;
        rendererReady.current = false;
        presented.current = false;
        setPhase(0);
        setLive(false);
        setModels(undefined);
        if (resources) {
          const owned = resources;
          requestAnimationFrame(() => owned.dispose());
        }
        if (scene?.isConnected) {
          pulse = requestAnimationFrame(() => {
            if (!scene.isConnected) return;
            ScrollTrigger.refresh();
            if (wasPastStage && showroom && showroomTop !== undefined) {
              window.scrollBy({ top: showroom.getBoundingClientRect().top - showroomTop, behavior: "instant" });
            } else if (wasInStage) {
              marker?.scrollIntoView({ block: "start", behavior: "instant" });
            }
          });
        }
      }
      cancelMotion.current = cleanup;
      return cleanup;
    }, surface);
    return () => { media.revert(); cancelMotion.current = undefined; };
  }, { scope: container });

  const item = assemblyPhases[phase];
  return (
    <section ref={container} className={styles.chapter} data-curtain-incoming data-curtain-readiness="poster" data-assembly-live={live || undefined}
      data-assembly-phase={item.id} aria-labelledby="engraving-title">
      <div className={styles.frame} ref={stage}>
        <div className={styles.glacier} aria-hidden="true" />
        <header className={styles.heading}>
          <p>The Art of Becoming</p>
          <h2 id="engraving-title">Made personal.<br /><em>Piece by piece.</em></h2>
        </header>
        <div className={styles.poster} data-foundation={phase === 0 || undefined}
          style={phase === 0 ? undefined : { backgroundImage: "url(" + item.image + ")" }}
          role="img" aria-label={item.alt} aria-hidden={live} />
        <div className={styles.canvas} role="img" aria-hidden={!live}
          aria-label="3D illustration of two published Memora rings, one with Fingerprint and one with SoundWave, followed by packaging and delivery.">
          {models && <StageBoundary onFailure={failed}>
            <Suspense fallback={null}>
              <Stage frame={frame} models={models} ready={ready} failed={failed} onInvalidate={onInvalidate} />
            </Suspense>
          </StageBoundary>}
        </div>
        {!live && phase > 0 && <div className={styles.posterCaption}>
          <strong>{item.title}</strong><p>{item.copy}</p>
        </div>}
        {assemblyNotes.map(({ id, title, copy }) => (
          <div className={styles.annotation} key={id} aria-hidden="true" data-assembly-annotation={id} ref={(node) => {
            if (node) annotations.current.set(id, node);
            else annotations.current.delete(id);
          }}>
            <strong className={styles.noteTitle}>{title}</strong>{copy && <p>{copy}</p>}
          </div>
        ))}
        <p className={styles.disclosure}>Illustrative design journey · Sample traces</p>
      </div>
    </section>
  );
}
