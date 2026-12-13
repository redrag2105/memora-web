"use client";

import { Component, lazy, Suspense, useCallback, useRef, useState, type ReactNode } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap-setup";
import { homeScrollProfile } from "@/lib/motion";
import { assemblyNotes, assemblyPacing, assemblyPhase, assemblyPhases, showroomRevealProgress, showroomRevealStart, type AssemblyNote } from "./assembly-score";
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

function notePosition(note: AssemblyNote, anchorX: number, anchorY: number, object: ScreenFootprint,
  width: number, height: number, noteWidth: number, noteHeight: number): { x: number; y: number } | undefined {
  const narrow = width <= 720;
  const margin = narrow ? 17 : 38, gap = narrow ? 14 : 24;
  const floor = narrow ? 185 : 178, ceiling = height - noteHeight - 54;
  const limitX = width - noteWidth - margin;
  const fitX = gsap.utils.clamp(margin, limitX), fitY = gsap.utils.clamp(floor, ceiling);
  const left = { x: object.left - noteWidth - gap, y: fitY(anchorY - noteHeight * .42) };
  const right = { x: object.right + gap, y: fitY(anchorY - noteHeight * .42) };
  const above = { x: fitX(anchorX - noteWidth * .42), y: object.top - noteHeight - gap };
  const below = { x: fitX(anchorX - noteWidth * .42), y: object.bottom + gap };
  const sides = note.dock === "left" ? [left, right] : [right, left];
  const choices = narrow ? [below, ...sides, above] : [sides[0], below, sides[1], above];
  const available = choices.filter(({ x, y }) => x >= margin && x <= limitX && y >= floor && y <= ceiling);
  if (narrow && available.length > 1) {
    const distance = ({ x, y }: { x: number; y: number }) => Math.hypot(
      anchorX - gsap.utils.clamp(x, x + noteWidth, anchorX),
      anchorY - gsap.utils.clamp(y, y + noteHeight, anchorY),
    );
    return available.reduce((nearest, position) => distance(position) < distance(nearest) ? position : nearest);
  }
  return available[0];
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
  const leader = useRef<SVGSVGElement>(null), line = useRef<SVGPathElement>(null), tip = useRef<SVGPathElement>(null);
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
    if (rendererReady.current && !presented.current && (stageFrame.scroll <= .088 || stageFrame.scroll >= .99)) {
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
        leader.current?.removeAttribute("data-active");
        shown = undefined;
        dock = undefined;
      };
      sharedFrame.readout = (note, x = -1, y = -1, bounds) => {
        if (!note || !bounds || x < 8 || x > width - 8 || y < 71 || y > height - 14) {
          hideNote();
          return;
        }
        const node = annotations.current.get(note.id), size = dimensions.get(note.id);
        if (!node || !size || !leader.current || !line.current || !tip.current) return;
        if (shown !== node) {
          hideNote();
        }
        const collides = dock && dock.x < bounds.right + 10 && dock.x + size.width > bounds.left - 10 &&
          dock.y < bounds.bottom + 10 && dock.y + size.height > bounds.top - 10;
        if (!dock || collides) dock = notePosition(note, x, y, bounds, width, height, size.width, size.height);
        if (!dock) {
          hideNote();
          return;
        }
        shown = node;
        node.setAttribute("data-active", "");
        leader.current.setAttribute("data-active", "");
        const p = sharedFrame.scroll;
        const opacity = smooth((p - note.start) / (note.inBy - note.start)) * smooth((note.end - p) / (note.end - note.fade));
        const draw = smooth((p - note.start) / ((note.inBy - note.start) * .7)) *
          smooth((note.end - p) / ((note.end - note.fade) * .8));
        node.style.setProperty("--note-title", String(opacity));
        node.style.setProperty("--note-copy", String(opacity * smooth((p - note.start - .006) / (note.inBy - note.start))));
        line.current.style.strokeDashoffset = String(1 - draw);
        leader.current.style.setProperty("--arrow-tip", String(smooth((draw - .86) / .14)));
        const { x: noteX, y: noteY } = dock;
        node.style.translate = noteX + "px " + noteY + "px";
        leader.current.style.opacity = String(opacity);
        const labelX = gsap.utils.clamp(noteX - 7, noteX + size.width + 7, x);
        const labelY = gsap.utils.clamp(noteY - 7, noteY + size.height + 7, y);
        const dx = x - labelX, dy = y - labelY;
        const bend = Math.min(42, Math.hypot(dx, dy) * .18);
        line.current.setAttribute("d", "M" + labelX + " " + labelY + " C" +
          (labelX + dx * .42) + " " + (labelY + dy * .10 - bend) + "," + (x - dx * .21) + " " +
          (y - dy * .34 + bend * .28) + "," + x + " " + y);
        const angle = Math.atan2(dy * .34 - bend * .28, dx * .21) * 180 / Math.PI;
        tip.current.setAttribute("transform", "translate(" + x + " " + y + ") rotate(" + angle + ")");
        leader.current.dataset.anchor = x.toFixed(1) + "," + y.toFixed(1);
      };
      const endMarker = scene.querySelector<HTMLElement>("[data-assembly-end]");
      const showroom = scene.parentElement?.querySelector<HTMLElement>("#showroom");
      const sceneTop = () => scene.getBoundingClientRect().top + window.scrollY;
      const start = () => sceneTop() + marker.offsetTop - (scene.hasAttribute("data-curtain-active")
        ? parseFloat(getComputedStyle(marker).scrollMarginTop) : 0);
      const stickyEnd = () => sceneTop() + (endMarker?.offsetTop ?? scene.offsetHeight) - windowStage.offsetHeight;
      const end = () => start() + (stickyEnd() - start()) / showroomRevealProgress;
      scene.setAttribute("data-assembly-active", "");
      const score = { pose: 0, scroll: 0 };
      let raw = 0;
      const paint = () => {
        const progress = score.pose;
        const index = assemblyPhase(progress);
        sharedFrame.progress = progress;
        sharedFrame.scroll = score.scroll;
        surface.style.setProperty("--glacier-amount", String(gsap.utils.clamp(0, 1, (progress - .866) / .134)));
        surface.style.setProperty("--heading-amount", String(1 - smooth((score.scroll - .082) / .073)));
        surface.style.setProperty("--disclosure-amount", String(1 - smooth((score.scroll - .947) / .041)));
        const reveal = raw >= 1 ? 1 : smooth((score.scroll - showroomRevealStart) / (showroomRevealProgress - showroomRevealStart));
        if (showroom) {
          showroom.style.setProperty("--showroom-entry", String(reveal));
        }
        surface.dataset.assemblyProgress = progress.toFixed(4);
        surface.dataset.assemblyScroll = score.scroll.toFixed(4);
        if (index !== lastPhase.current) {
          lastPhase.current = index;
          setPhase(index);
        }
        offerLive();
        if (!document.hidden && presented.current && score.scroll < 1) sharedFrame.invalidate?.();
      };
      const timeline = gsap.timeline({
        onUpdate: paint,
        scrollTrigger: {
          id: "memora-art-of-becoming", trigger: scene,
          start, end, scrub: homeScrollProfile().assemblyScrub, invalidateOnRefresh: true,
          onUpdate: ({ progress }) => { raw = progress; surface.dataset.assemblyRaw = progress.toFixed(4); },
          onRefresh: ({ progress }) => { raw = progress; measure(); paint(); },
        },
      });
      assemblyPacing.slice(1).forEach(([scroll, pose], index) => {
        const [from, fromPose] = assemblyPacing[index];
        timeline.fromTo(score, { scroll: from, pose: fromPose },
          { scroll, pose, duration: scroll - from, ease: "none", immediateRender: false }, from);
      });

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
        if (scene.dataset.curtainState === "revealed") sharedFrame.invalidate?.();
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
        surface?.style.removeProperty("--disclosure-amount");
        showroom?.style.removeProperty("--showroom-entry");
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
        <svg ref={leader} className={styles.leader} data-assembly-leader aria-hidden="true">
          <path ref={line} pathLength="1" />
          <path ref={tip} className={styles.tip} d="M-8 -4Q-4 -1 0 0Q-4 1 -8 4" />
        </svg>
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
