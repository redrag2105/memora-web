"use client";

import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { restorePageScroll } from "@/components/landing/lenis-scroll-bridge";
import { gsap, requestScrollRefresh, useGSAP } from "@/lib/gsap-setup";
import { homeScrollProfile } from "@/lib/motion";
import { stackedAssembly, assemblyNote, assemblyNotes, assemblyPhase, assemblyPhases, assemblyStep, assemblySteps, assemblyTrace, assemblyTraces, sampleAssemblyPose, showroomRevealProgress, showroomRevealStart, weightedGlide, type AssemblyNote, type AssemblyTrace } from "./assembly-score";
import type { AssemblyModels } from "./assembly-models";
import type { AssemblyFrame, ScreenFootprint, ScreenQuad } from "./assembly-stage";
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
  const narrow = stackedAssembly(width, height);
  const inset = narrow ? 24 : gsap.utils.clamp(42, 76, width * .052);
  const right = width - noteWidth - inset;
  const x = note.dock === "right" && !narrow ? right : inset;
  const top = note.id === "blank" ? (narrow ? 224 : 262) : (narrow ? 118 : 124);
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
    { x: left, y: note.id === "blank" || narrow ? top : 94 }, { x: left, y: bottom + 14 },
  ]);
  return available.find((position) => clears(position, narrow ? 34 : 48)) ?? available.find((position) => clears(position, 20)) ??
    edgesWithClearance.find((position) => position.x >= inset && position.x <= right && clears(position, 20));
}

// The flat specimen waits beside the ring, clear of both rings and of the note on screen.
function specimenPosition(trace: AssemblyTrace, obstacles: ScreenFootprint[], width: number, height: number,
  size: { width: number; height: number }): { x: number; y: number } | undefined {
  const narrow = stackedAssembly(width, height);
  const inset = narrow ? 24 : gsap.utils.clamp(42, 76, width * .052);
  const top = narrow ? 112 : 124;
  const bottom = height - size.height - (narrow ? 64 : 76);
  if (bottom < top) return undefined;
  const left = inset, right = width - size.width - inset, centre = (width - size.width) / 2;
  const middle = gsap.utils.clamp(top, bottom, height * .5 - size.height / 2);
  const subject = obstacles[0];
  const [near, far] = subject && width - subject.right > subject.left ? [right, left] : [left, right];
  const choices = narrow ? [{ x: centre, y: top }, { x: centre, y: bottom }]
    : trace.id === "fingerprint"
      ? [{ x: near, y: middle }, { x: far, y: middle }, { x: near, y: top }, { x: near, y: bottom }, { x: far, y: top }, { x: far, y: bottom }]
      // The Bar enters from the right during this scan, so the recording stays on the left.
      : [{ x: left, y: bottom }, { x: left, y: top }, { x: centre, y: top }, { x: left, y: middle }];
  const clears = (position: { x: number; y: number }, gap: number) =>
    obstacles.every((object) => clearsProduct(position, object, size.width, size.height, gap));
  return choices.find((position) => clears(position, narrow ? 34 : 48)) ?? choices.find((position) => clears(position, 20));
}

const pad = (value: number) => String(value).padStart(2, "0");

// The flat mark's box mapped onto the projected source: its centre onto the quad's centre and
// its sides onto the quad's mean side vectors. `amount` blends from the mark's own place.
function landingMatrix(quad: ScreenQuad, home: { x: number; y: number }, width: number, height: number, amount: number) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = quad;
  const a = (x1 + x3 - x0 - x2) / 2 / width, b = (y1 + y3 - y0 - y2) / 2 / width;
  const c = (x2 + x3 - x0 - x1) / 2 / height, d = (y2 + y3 - y0 - y1) / 2 / height;
  const e = (x0 + x1 + x2 + x3) / 4 - (a * width + c * height) / 2 - home.x;
  const f = (y0 + y1 + y2 + y3) / 4 - (b * width + d * height) / 2 - home.y;
  const blend = (from: number, to: number) => (from + (to - from) * amount).toFixed(4);
  return `matrix(${blend(1, a)}, ${blend(0, b)}, ${blend(0, c)}, ${blend(1, d)}, ${blend(0, e)}, ${blend(0, f)})`;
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
      {[
        ...assemblyPhases.slice(0, 4),
        { id: "message", title: "Add a message", copy: "Choose a name, a date or a short message.", image: "/showcase/assembly/text.webp", alt: "The word Always engraved on the band" },
        ...assemblyPhases.slice(4),
      ].map(({ id, title, copy, image, alt }) => (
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
  const specimens = useRef(new Map<AssemblyTrace["id"], HTMLElement>());
  const frame = useRef<AssemblyFrame>({ progress: 0, scroll: 0 });
  const releaseRenderer = useRef<(() => void) | undefined>(undefined);
  const [models, setModels] = useState<AssemblyModels>();
  const [live, setLive] = useState(false);
  const [phase, setPhase] = useState(0);
  const lastPhase = useRef(0);
  const [step, setStep] = useState(0);
  const lastStep = useRef(0);
  const rendererReady = useRef(false);
  const presented = useRef(false);
  const offerLive = useCallback(() => {
    // The renderer takes over as soon as it is ready, wherever the score is: the poster
    // crossfades into the live stage, which already shows the current pose. Only a curtain
    // still in motion holds the swap; the handoff observer offers it again once revealed.
    // Waiting for the foundation instead left a fast first pass, or a reader who entered
    // while the models loaded, on the stills for the rest of the chapter.
    const stageFrame = frame.current;
    const curtain = Number(container.current?.parentElement?.style.getPropertyValue("--curtain-progress") || 0);
    if (rendererReady.current && !presented.current && (curtain <= .08 || curtain >= .997)) {
      presented.current = true;
      setLive(true);
      stageFrame.invalidate?.();
    }
  }, []);
  const ready = useCallback(() => { rendererReady.current = true; offerLive(); }, [offerLive]);
  const failed = useCallback(() => { releaseRenderer.current?.(); }, []);
  const onInvalidate = useCallback((invalidate?: () => void) => { frame.current.invalidate = invalidate; }, []);

  useEffect(() => {
    // The specimen is the published sample SVG used as a mask, so it is rasterized once
    // and travels as a layer instead of repainting every path while it moves.
    if (!models) return;
    const urls = assemblyTraces.map(({ id }) => {
      const node = specimens.current.get(id)?.querySelector<HTMLElement>("[data-specimen-ink]");
      const url = URL.createObjectURL(new Blob([(id === "fingerprint" ? models.signet : models.bar).sample], { type: "image/svg+xml" }));
      node?.style.setProperty("--specimen", `url("${url}")`);
      return { node, url };
    });
    return () => urls.forEach(({ node, url }) => {
      node?.style.removeProperty("--specimen");
      URL.revokeObjectURL(url);
    });
  }, [models]);

  useGSAP(() => {
    const surface = container.current;
    const windowStage = stage.current;
    const scene = surface?.parentElement;
    const marker = scene?.querySelector<HTMLElement>("#capabilities");
    if (!surface || !windowStage || !scene || !marker) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference) and (min-height: 690px)", () => {
      const network = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (!window.WebGL2RenderingContext || network?.saveData) return;
      const sharedFrame = frame.current;
      let request: AbortController | undefined;
      let resources: AssemblyModels | undefined;
      let running = true;
      let started = false;
      let nearStage = false;
      let onScreen = false;
      let lastScroll = -Infinity;
      let preparationTimer = 0;
      let idleFrame: number | undefined;
      let pendingMount = false;
      let lastPose = -1;
      let lastNote: AssemblyNote | undefined;
      let lastOverlay = -1;
      let deadline = 0;
      let retryTimer = 0;
      let width = 0, height = 0;
      let pulse = 0;
      let shown: HTMLDivElement | undefined;
      const dimensions = new Map<AssemblyNote["id"], { width: number; height: number }>();
      const specimenSizes = new Map<AssemblyTrace["id"], { width: number; height: number; mark: number; markHeight: number }>();
      let specimen: HTMLElement | undefined;
      let home: { x: number; y: number } | undefined;
      let dock: ReturnType<typeof notePosition>;
      const measure = () => {
        width = windowStage.clientWidth;
        height = windowStage.clientHeight;
        annotations.current.forEach((node, id) => {
          dimensions.set(id, { width: node.offsetWidth, height: node.offsetHeight });
        });
        specimens.current.forEach((node, id) => {
          const mark = node.firstElementChild as HTMLElement;
          specimenSizes.set(id, { width: node.offsetWidth, height: node.offsetHeight, mark: mark.offsetWidth, markHeight: mark.offsetHeight });
        });
        dock = undefined;
        home = undefined;
        lastPose = -1;
      };
      const hideNote = () => {
        shown?.removeAttribute("data-active");
        shown = undefined;
        dock = undefined;
      };
      const hideSpecimen = () => {
        specimen?.removeAttribute("data-active");
        specimen = undefined;
        home = undefined;
      };
      sharedFrame.trace = (trace, target, subject, companion) => {
        const node = trace && specimens.current.get(trace.id), size = trace && specimenSizes.get(trace.id);
        if (!trace || !target || !node || !size || !node.firstElementChild) {
          hideSpecimen();
          return;
        }
        if (specimen !== node) {
          hideSpecimen();
          specimen = node;
        }
        const scan = unit((sharedFrame.scroll - trace.scan[0]) / (trace.scan[1] - trace.scan[0]));
        const flight = unit((sharedFrame.progress - trace.flight[0]) / (trace.flight[1] - trace.flight[0]));
        const noteSize = shown && dimensions.get(shown.dataset.assemblyAnnotation as AssemblyNote["id"]);
        const obstacles = [subject, companion, dock && noteSize
          ? { left: dock.x, top: dock.y, right: dock.x + noteSize.width, bottom: dock.y + noteSize.height } : undefined]
          .filter((object): object is ScreenFootprint => !!object);
        // The specimen keeps its place once it starts to travel; before that it moves aside
        // if a ring or a note comes into its way and a clear place exists.
        if (!home || (flight === 0 && !obstacles.every((object) => clearsProduct(home!, object, size.width, size.height, 20)))) {
          const entering = !home;
          const next = specimenPosition(trace, obstacles, width, height, size);
          if (!next && entering) {
            hideSpecimen();
            return;
          }
          if (next) {
            home = next;
            node.style.transition = entering ? "none" : "";
            node.style.translate = `${home.x}px ${home.y}px`;
            if (entering) {
              void node.offsetWidth;
              node.style.removeProperty("transition");
            }
          }
        }
        if (!home) return;
        node.setAttribute("data-active", "");
        // The specimen arrives over the floating source in its perspective, then the two
        // crossfade; the stage fades the source in over the same last part of the flight.
        const travel = weightedGlide(flight / .72);
        (node.firstElementChild as HTMLElement).style.transform = landingMatrix(target, home, size.mark, size.markHeight, travel);
        node.style.setProperty("--scan", scan.toFixed(4));
        node.style.setProperty("--scan-line", Math.min(1, scan * 10, (1 - scan) * 10).toFixed(3));
        node.style.setProperty("--specimen-amount", (smooth(scan * 4) * (1 - smooth((flight - .62) / .38))).toFixed(3));
        node.style.setProperty("--caption-amount", (smooth(scan * 2 - .4) * (1 - smooth(flight / .4))).toFixed(3));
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
        node.style.setProperty("--note-rise", ((1 - enter) * 11 - (1 - exit) * 8).toFixed(2) + "px");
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
      const styleValues = new Map<string, string>();
      const publish = (element: HTMLElement, property: string, value: string) => {
        if (styleValues.get(property) === value) return;
        styleValues.set(property, value);
        element.style.setProperty(property, value);
      };
      let raw = 0;
      const paint = () => {
        // The pose follows the weighted score through the release as well; the stage
        // carries its remaining momentum while the Gallery rises over it.
        const phaseScroll = score.scroll;
        const progress = sampleAssemblyPose(phaseScroll);
        const index = assemblyPhase(progress);
        sharedFrame.progress = progress;
        sharedFrame.scroll = phaseScroll;
        const night = 1 - weightedGlide((progress - .694) / .08);
        publish(surface, "--night", night.toFixed(4));
        publish(surface, "--orbit", (progress * 68 - 27).toFixed(2) + "deg");
        publish(surface, "--beam", (Math.sin(progress * 13 - 1) * 17).toFixed(2) + "%");
        publish(surface, "--glacier-amount", String(gsap.utils.clamp(0, 1, (progress - .866) / .134)));
        publish(surface, "--heading-amount", String(1 - weightedGlide((score.scroll - .026) / .064)));
        publish(surface, "--heading-shift", (-56 * weightedGlide(score.scroll / .1)).toFixed(2) + "px");
        publish(surface, "--disclosure-amount", String(1 - smooth((score.scroll - .947) / .041)));
        if (!presented.current) publish(surface, "--poster-pose", progress.toFixed(4));
        const reveal = smooth((raw - showroomRevealStart) / (showroomRevealProgress - showroomRevealStart));
        if (showroom?.hasAttribute("data-showroom-journey")) {
          publish(showroom, "--showroom-entry", String(reveal));
          showroom.inert = raw > showroomRevealStart && raw < showroomRevealProgress;
        } else if (showroom?.inert) {
          showroom.inert = false;
        }
        surface.dataset.assemblyProgress = progress.toFixed(4);
        surface.dataset.assemblyScroll = phaseScroll.toFixed(4);
        if (index !== lastPhase.current) {
          lastPhase.current = index;
          setPhase(index);
        }
        const stepIndex = assemblyStep(phaseScroll);
        if (stepIndex !== lastStep.current) {
          lastStep.current = stepIndex;
          setStep(stepIndex);
        }
        offerLive();
        if (onScreen && !document.hidden && rendererReady.current) {
          const note = assemblyNote(phaseScroll);
          const trace = assemblyTrace(phaseScroll, progress);
          // The camera keeps travelling during stable object poses while the page scrolls.
          // Quantise camera-only changes to avoid repainting the last pixels of the scrub.
          const overlay = trace || (note && (phaseScroll < note.inBy || phaseScroll > note.fade))
            ? phaseScroll : Math.round(phaseScroll * 1200) / 1200;
          if (progress !== lastPose || note !== lastNote || overlay !== lastOverlay) {
            lastPose = progress;
            lastNote = note;
            lastOverlay = overlay;
            sharedFrame.invalidate?.();
          }
        }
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

      const loadPreview = (canRetry: boolean) => {
        if (!running) return;
        const attempt = new AbortController();
        request = attempt;
        function fallback() {
          if (request !== attempt) return;
          request = undefined;
          window.clearTimeout(deadline);
          attempt.abort();
          if (canRetry) retryTimer = window.setTimeout(() => loadPreview(false), 800);
        }
        deadline = window.setTimeout(fallback, 20000);
        const modelsTask = import("./assembly-models").then(({ prepareAssembly }) => prepareAssembly(attempt.signal));
        void Promise.allSettled([modelsTask, loadStage()]).then(([result, renderer]) => {
          if (result.status === "rejected") throw result.reason;
          if (renderer.status === "rejected") { result.value.dispose(); throw renderer.reason; }
          return result.value;
        }).then((result) => {
          if (!running || request !== attempt) { result.dispose(); return; }
          request = undefined;
          window.clearTimeout(deadline);
          resources = result;
          pendingMount = true;
          schedulePreparation();
        }, (problem: unknown) => {
          if (running && request === attempt) {
            if (process.env.NODE_ENV === "development") console.warn("MEMORA Chapter II preview:", problem instanceof Error ? problem.message : "asset unavailable");
            fallback();
          }
        });
      };
      const prepare = () => {
        if (started || !running) return;
        started = true;
        loadPreview(true);
      };
      const canPrepare = () => running && nearStage && !document.hidden &&
        !document.documentElement.hasAttribute("data-dialog-scroll-lock") &&
        (!scene.hasAttribute("data-curtain-active") || scene.dataset.curtainState === "revealed");
      // The poster follows the score as soon as scrolling begins. Decode and mount the first
      // WebGL scene in a quiet slot once the curtain has exposed the chapter.
      function schedulePreparation() {
        if (!canPrepare() || started && !pendingMount || preparationTimer || idleFrame !== undefined) return;
        preparationTimer = window.setTimeout(() => {
          preparationTimer = 0;
          if (!canPrepare()) return;
          const run = () => {
            idleFrame = undefined;
            if (!canPrepare()) return;
            if (performance.now() - lastScroll < 120) { schedulePreparation(); return; }
            if (pendingMount) {
              pendingMount = false;
              setModels(resources);
              window.removeEventListener("scroll", recordScroll);
            } else prepare();
          };
          if ("requestIdleCallback" in window) idleFrame = window.requestIdleCallback(run, { timeout: 500 });
          else run();
        }, Math.max(0, 120 - (performance.now() - lastScroll)));
      }
      const recordScroll = () => { lastScroll = performance.now(); };
      const dropRenderer = () => {
        const owned = resources;
        resources = undefined;
        rendererReady.current = false;
        presented.current = false;
        setModels(undefined);
        setLive(false);
        if (owned) requestAnimationFrame(() => owned.dispose());
      };
      releaseRenderer.current = () => {
        dropRenderer();
        paint();
      };
      const visible = new IntersectionObserver(([entry]) => {
        nearStage = entry.isIntersecting;
        schedulePreparation();
      }, { rootMargin: "0px 0px 180px" });
      visible.observe(windowStage);
      const visibility = new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        if (onScreen) {
          lastPose = -1;
          paint();
        }
      });
      visibility.observe(windowStage);
      const remeasure = new ResizeObserver(measure);
      remeasure.observe(windowStage);
      annotations.current.forEach((node) => remeasure.observe(node));
      specimens.current.forEach((node) => remeasure.observe(node));
      const handoff = new MutationObserver(() => {
        schedulePreparation();
        if (scene.dataset.curtainState === "revealed") {
          offerLive();
          sharedFrame.invalidate?.();
        }
      });
      handoff.observe(scene, { attributes: true, attributeFilter: ["data-curtain-state"] });
      const lock = new MutationObserver(schedulePreparation);
      lock.observe(document.documentElement, { attributeFilter: ["data-dialog-scroll-lock"] });
      window.addEventListener("scroll", recordScroll, { passive: true });
      const visibilityChanged = () => { paint(); schedulePreparation(); };
      document.addEventListener("visibilitychange", visibilityChanged);
      requestScrollRefresh();

      function cleanup() {
        if (!running) return;
        running = false;
        const wasInStage = window.scrollY >= start() && window.scrollY < end();
        const showroomTop = showroom?.getBoundingClientRect().top;
        const wasPastStage = window.scrollY >= end();
        request?.abort();
        window.clearTimeout(deadline);
        window.clearTimeout(retryTimer);
        window.clearTimeout(preparationTimer);
        if (idleFrame !== undefined) window.cancelIdleCallback(idleFrame);
        cancelAnimationFrame(pulse);
        visible.disconnect();
        visibility.disconnect();
        remeasure.disconnect();
        handoff.disconnect();
        lock.disconnect();
        window.removeEventListener("scroll", recordScroll);
        document.removeEventListener("visibilitychange", visibilityChanged);
        timeline.scrollTrigger?.kill();
        timeline.kill();
        scene?.removeAttribute("data-assembly-active");
        surface?.removeAttribute("data-assembly-progress");
        surface?.removeAttribute("data-assembly-scroll");
        surface?.style.removeProperty("--glacier-amount");
        for (const prop of ["--night", "--orbit", "--beam"]) surface?.style.removeProperty(prop);
        surface?.style.removeProperty("--heading-amount");
        surface?.style.removeProperty("--heading-shift");
        surface?.style.removeProperty("--disclosure-amount");
        surface?.style.removeProperty("--poster-pose");
        showroom?.style.removeProperty("--showroom-entry");
        if (showroom) showroom.inert = false;
        surface?.removeAttribute("data-assembly-raw");
        hideNote();
        hideSpecimen();
        delete sharedFrame.readout;
        delete sharedFrame.trace;
        lastPhase.current = 0;
        lastStep.current = 0;
        setStep(0);
        sharedFrame.progress = 0;
        sharedFrame.scroll = 0;
        setPhase(0);
        dropRenderer();
        if (scene?.isConnected) {
          pulse = requestAnimationFrame(() => {
            if (!scene.isConnected) return;
            if (wasPastStage && showroom && showroomTop !== undefined) {
              restorePageScroll(window.scrollY + showroom.getBoundingClientRect().top - showroomTop);
            } else if (wasInStage) {
              marker?.scrollIntoView({ block: "start", behavior: "instant" });
            }
            requestScrollRefresh();
          });
        }
      }
      return cleanup;
    }, surface);
    return () => { media.revert(); releaseRenderer.current = undefined; };
  }, { scope: container });

  const item = assemblyPhases[phase];
  return (
    <section ref={container} className={styles.chapter} data-curtain-incoming data-curtain-readiness="poster" data-assembly-live={live || undefined}
      data-assembly-phase={item.id} aria-labelledby="engraving-title">
      <div className={styles.frame} ref={stage}>
        <div className={styles.atelier} aria-hidden="true"><i /><i /></div>
        <div className={styles.glacier} aria-hidden="true" />
        <header className={styles.heading}>
          <p>Chapter II</p>
          <h2 id="engraving-title">The Art of<br /><em>Becoming</em></h2>
          <p className={styles.intro}>A touch. A voice. A memory in gold.</p>
        </header>
        <div className={styles.poster} role="img" aria-label={item.alt} aria-hidden={live}>
          {assemblyPhases.slice(Math.max(0, phase - 1), phase + 2).map((still) => (
            <div className={styles.posterImage} key={still.id} data-foundation={still.start === 0 || undefined}
              style={still.start === 0 ? undefined : {
                "--poster-start": still.start - .025, backgroundImage: `url(${still.image})`,
              } as CSSProperties} />
          ))}
        </div>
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
            <strong className={styles.noteTitle}><span>{title}</span></strong>{copy && <p>{copy}</p>}
          </div>
        ))}
        {assemblyTraces.map(({ id, label }) => (
          <figure className={styles.specimen} key={id} data-trace={id} aria-hidden="true" ref={(node) => {
            if (node) specimens.current.set(id, node);
            else specimens.current.delete(id);
          }}>
            <div className={styles.specimenMark}><span className={styles.specimenInk} data-specimen-ink /></div>
            <figcaption>{label}</figcaption>
          </figure>
        ))}
        {live && <ol className={styles.steps} aria-label="Design journey steps">
          {assemblySteps.map(({ id, label }, index) => (
            <li key={id} data-label={pad(index + 1) + " " + label} aria-current={index === step ? "step" : undefined}>
              <span>{pad(index + 1)}</span> {label}
            </li>
          ))}
        </ol>}
        <p className={styles.disclosure}>Illustration · Sample traces</p>
      </div>
    </section>
  );
}
