"use client";

import { useRef, type RefObject } from "react";
import { CustomEase, gsap, requestScrollRefresh, ScrollTrigger, useGSAP } from "@/lib/gsap-setup";
import { envelopeById, envelopeOpenAngle } from "./envelope-registry";
import { createScrollPace } from "../scroll-pace";

/** Pinned, scroll-scored opening. Everything else follows the document and opens on request. */
export const scrollScoreQuery = "(min-width: 981px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)";

const gallerySettledAt = .98;
const drawerSettledAt = .86;
const sealedAt = .15;
const pocketClearAt = .60;
const flapOpenedAt = .47;
const memoryScrollPace = createScrollPace([
  [0, 0], [.12, .14], [.24, .28], [.39, flapOpenedAt], [.52, pocketClearAt], [.63, .71], [.80, .86], [.96, gallerySettledAt], [1, 1],
]);

type Geometry = {
  arrive: number; inX: number; inY: number; inScale: number; riseY: number; drop: number;
  turnScale: number; lift: number; orientation: number;
};

const px = (value: number) => `${Math.round(value * 10) / 10}px`;
const layoutProperties = ["--env-s", "--env-x", "--env-y", "--poster-h", "--gallery-x", "--gallery-y", "--spread",
  "--pocket-left", "--pocket-right", "--pocket-base"];

function measure(root: HTMLElement, scrollMode: boolean): Geometry | undefined {
  const scene = root.querySelector<HTMLElement>("[data-memory-scene]");
  const heading = root.querySelector<HTMLElement>("[data-memory-heading]");
  const controls = root.querySelector<HTMLElement>("[data-memory-controls]");
  const envelope = envelopeById(scene?.dataset.envelope ?? "");
  if (!scene || !heading || !controls || !envelope) return;
  const { body, hinge, flapHeight, posterInside } = envelope;
  const box = scene.getBoundingClientRect();
  const head = heading.getBoundingClientRect();
  const tools = controls.getBoundingClientRect();
  const { width, height } = box;
  if (!width || !height) return;

  const top = scrollMode ? head.bottom - box.top + 13 : 12;
  const bottom = scrollMode ? tools.top - box.top - 12 : height - 12;
  const posterHeight = Math.min(590, bottom - top, (scrollMode ? width * .335 : width * .82) / .75);
  if (posterHeight < 170) return;
  const galleryX = width / 2;
  const galleryY = top + (bottom - top) / 2;

  const envelopeY = galleryY + posterHeight * (scrollMode ? .08 : .05);
  const bodyWidth = scrollMode ? Math.min(width * .42, posterHeight * 1.12, 625) : Math.min(width * .90, 456);
  // Opened, the flap reaches its own length above the hinge. Keep that tip below the navbar.
  const bodyCentre = body.y + body.height / 2;
  const reach = bodyCentre - hinge.y + flapHeight;
  const scale = Math.min(bodyWidth / body.width, scrollMode ? (envelopeY - 100) / reach : Infinity);
  const artboardLeft = galleryX - hinge.x * scale;
  const artboardTop = envelopeY - bodyCentre * scale;
  const bodyTop = artboardTop + body.y * scale;
  // Preserve the portrait's 3:4 proportions when a manifest limit is rounded to a pixel.
  const rotatedWidth = Math.min(posterInside.maxRotatedWidth, posterInside.maxRotatedHeight / .75) * scale;
  const rotatedHeight = rotatedWidth * .75;

  // The poster rises straight out of the pocket, and must stay clear of the heading while it does.
  const posterLeft = artboardLeft + posterInside.centerX * scale - rotatedWidth / 2;
  const clearsHeading = posterLeft > head.right - box.left + 16;
  const riseTop = scrollMode ? (clearsHeading ? Math.max(118, top - 59) : head.bottom - box.top + 14) : 9;
  const riseY = riseTop + rotatedHeight / 2;
  // This is the highest part of the front pocket, including its shoulders on either side.
  const drop = Math.max(0, riseY + rotatedHeight / 2 + 10 - bodyTop);
  const posterWidth = posterHeight * .75;
  const inScale = rotatedWidth / posterHeight;
  // A turning portrait is wider on the diagonal. Allow for that sweep on narrow screens.
  const turnScale = Math.min(inScale, (width - 28) / Math.hypot(posterWidth, posterHeight));
  const sideHalf = .37 * (posterWidth * Math.cos(.126) + posterHeight * Math.sin(.126));
  const gutter = (box.left - root.getBoundingClientRect().left) + Math.min(56, width * .04);
  const spread = width <= 640 ? posterWidth * .52 : Math.min(posterWidth * .64, (width / 2 - gutter - sideHalf) / 1.82);

  const style = scene.style;
  style.setProperty("--env-s", String(scale));
  style.setProperty("--env-x", px(artboardLeft));
  style.setProperty("--env-y", px(artboardTop));
  style.setProperty("--poster-h", px(posterHeight));
  style.setProperty("--gallery-x", px(galleryX));
  style.setProperty("--gallery-y", px(galleryY));
  style.setProperty("--spread", px(spread));
  style.setProperty("--pocket-left", px(artboardLeft + body.x * scale));
  style.setProperty("--pocket-right", px(width - artboardLeft - (body.x + body.width) * scale));
  style.setProperty("--pocket-base", px(artboardTop + (body.y + body.height) * scale));

  return {
    arrive: scrollMode ? Math.min(24, height * .04) : 0,
    inX: (posterInside.centerX - hinge.x) * scale,
    inY: artboardTop + posterInside.centerY * scale - galleryY,
    inScale, turnScale, lift: Math.min(32, width * .04), orientation: posterInside.orientationDegrees,
    riseY: riseY - galleryY,
    drop,
  };
}

// Keep one pose for the envelope and artwork. It can be re-evaluated against new stage geometry
// without changing the selected poster or the caller's scroll position.
type Frame = ReturnType<typeof sealedFrame>;
const units: Partial<Record<keyof Frame, string>> = { ey: "px", hx: "px", hy: "px", lift: "px", er: "deg", flap: "deg", hr: "deg", pitch: "deg" };

/** The sealed, arrived-from-below frame every segment starts from. */
function sealedFrame(g: Geometry) {
  return {
    ey: g.arrive, er: -2.4, "env-lift": 1, es: 1, eo: 1,
    "seal-lift": 0, "seal-away": 0, flap: 0, "flap-shade": 0, "flap-face": 0, "flap-z": 5,
    hx: g.inX, hy: g.inY, hr: g.orientation, hs: g.inScale, hz: 3,
    ho: 0, lift: 0, pitch: 0, fan: 0, "fan-outer": 0, tools: 0,
  };
}
const scoreProperties = Object.keys(sealedFrame({
  arrive: 0, inX: 0, inY: 0, inScale: 1, riseY: 0, drop: 0, turnScale: 1, lift: 0, orientation: 0,
})).map((key) => `--${key}`);

function write(target: HTMLElement, state: Frame, written: Partial<Frame>) {
  for (const [key, value] of Object.entries(state) as [keyof Frame, number][]) {
    const rounded = Math.round(value * 1e4) / 1e4;
    if (written[key] === rounded) continue;
    written[key] = rounded;
    target.style.setProperty(`--${key}`, `${rounded}${units[key] ?? ""}`);
  }
}

function compose(target: HTMLElement, geometry: () => Geometry, onUpdate: (progress: number) => void,
  mode: "scroll" | "tap" | "drawer" = "drawer") {
  const settle = CustomEase.create("", "M0,0 C.18,.62 .32,1 1,1");
  const slide = CustomEase.create("", "M0,0 C.38,0 .22,1 1,1");
  const turn = CustomEase.create("", "M0,0 C.3,0 .18,1 1,1");
  const spread = CustomEase.create("", "M0,0 C.22,0 .24,.37 .48,.72 .67,.93 .84,1 1,1");
  const g = geometry;
  const state = sealedFrame(g());
  const written: Partial<Frame> = {};
  const score = gsap.timeline({
    paused: true, defaults: { ease: "none", immediateRender: false },
    onUpdate: () => { write(target, state, written); onUpdate(score.progress()); },
  });
  const at = (position: number, from: gsap.TweenVars, to: gsap.TweenVars) => score.fromTo(state, from, to, position);

  // In the scroll score, the envelope is still settling when the seal starts to lift.
  at(0, { ey: () => g().arrive, er: -2.4, "env-lift": 1 }, {
    ey: 0, er: 0, "env-lift": 0, duration: mode === "scroll" ? .19 : .13, ease: mode === "scroll" ? "sine.out" : settle,
  });
  at(.14, { ho: 0 }, { ho: 1, duration: 0 });
  // 16–31 · the wax seal lifts, then is set down on the pocket.
  at(.16, { "seal-lift": 0 }, { "seal-lift": 1, duration: .065, ease: "sine.inOut" });
  at(.21, { "seal-away": 0 }, { "seal-away": 1, duration: .10, ease: "power2.inOut" });
  at(.255, { "seal-lift": 1 }, { "seal-lift": 0, duration: .055, ease: "power1.in" });
  // The full-artboard pivot stays on the hinge. After edge-on, the lining sits behind the pocket.
  const openAngle = envelopeOpenAngle;
  const edgeAngle = openAngle / 2;
  at(.30, { flap: 0, "flap-shade": 0 }, { flap: edgeAngle, "flap-shade": .17, duration: .085, ease: "sine.in" });
  at(.385, { "flap-face": 0, "flap-z": 5 }, { "flap-face": 1, "flap-z": 1, duration: 0 });
  at(.385, { flap: edgeAngle, "flap-shade": .17 }, { flap: openAngle, "flap-shade": 0, duration: .085, ease: "sine.out" });
  // 47–73 · the poster slides fully out of the pocket, turns upright and comes forward.
  at(flapOpenedAt, { hy: () => g().inY, ey: 0 }, { hy: () => g().riseY, ey: () => g().drop, duration: pocketClearAt - flapOpenedAt, ease: slide });
  at(pocketClearAt, { hz: 3 }, { hz: 30, duration: 0 });
  at(pocketClearAt, { hx: () => g().inX, hy: () => g().riseY, hr: () => g().orientation },
    { hx: 0, hy: 0, hr: 0, duration: .13, ease: turn });
  at(.60, { hs: () => g().inScale }, { hs: () => g().turnScale, duration: .05, ease: "sine.out" });
  at(.65, { hs: () => g().turnScale }, { hs: 1, duration: .08, ease: "sine.inOut" });
  at(.60, { lift: 0, pitch: 0 }, { lift: () => g().lift, pitch: -7, duration: .055, ease: "sine.out" });
  at(.655, { lift: () => g().lift, pitch: -7 }, { lift: 0, pitch: 0, duration: .075, ease: "sine.inOut" });
  at(.60, { ey: () => g().drop, es: 1 }, { ey: () => g().drop + 32, es: .94, duration: .17, ease: "power1.inOut" });
  at(.65, { eo: 1 }, { eo: 0, duration: .14, ease: "power1.in" });
  if (mode !== "drawer") {
    // Leave space for the inner prints to travel before the outer pair follows.
    at(.70, { fan: 0 }, { fan: 1, duration: .26, ease: spread });
    at(.755, { "fan-outer": 0 }, { "fan-outer": 1, duration: .215, ease: spread });
    at(.88, { tools: 0 }, { tools: 1, duration: .10, ease: "sine.out" });
  } else {
    at(.72, { fan: 0 }, { fan: 1, duration: .13, ease: spread });
    at(.80, { tools: 0 }, { tools: 1, duration: .06, ease: "sine.out" });
  }
  score.to({}, { duration: .1 }, .9);

  /** Rebuild the requested pose from the sealed frame and the current envelope geometry. */
  const renderAt = (progress: number) => {
    score.invalidate();
    score.progress(1, true).progress(0, true);
    Object.assign(state, sealedFrame(g()));
    score.progress(progress, true);
    write(target, state, written);
    onUpdate(progress);
  };
  renderAt(0);
  return { score, renderAt };
}

/** Use the shared paper poses in a compact, click-driven stage. */
export function createDrawerMemoryOpening(stage: HTMLElement, scene: HTMLElement, maxPosterHeight = 352) {
  const envelope = envelopeById(scene.dataset.envelope ?? "");
  if (!envelope) return;
  const { body, hinge, flapHeight, posterInside } = envelope;

  function measureDrawer(): Geometry {
    const { width, height } = stage.getBoundingClientRect();
    const bodyCentre = body.y + body.height / 2;
    const centreY = height * .63;
    const scale = Math.min(width * .76 / body.width, (centreY - 12) / (bodyCentre - hinge.y + flapHeight),
      (height - centreY - 12) / (body.height / 2), .35);
    const artboardLeft = width / 2 - hinge.x * scale;
    const artboardTop = centreY - bodyCentre * scale;
    const rotatedWidth = Math.min(posterInside.maxRotatedWidth, posterInside.maxRotatedHeight / .75) * scale;
    const rotatedHeight = rotatedWidth * .75;
    const posterHeight = Math.min(height - 30, width * .86 / .75, maxPosterHeight);
    const galleryY = height / 2;
    const riseY = 14 + rotatedHeight / 2;
    const drop = Math.max(0, riseY + rotatedHeight / 2 + 8 - (artboardTop + body.y * scale));
    stage.style.setProperty("--env-s", String(scale));
    stage.style.setProperty("--env-x", px(artboardLeft));
    stage.style.setProperty("--env-y", px(artboardTop));
    stage.style.setProperty("--pocket-base", px(artboardTop + (body.y + body.height) * scale));
    stage.style.setProperty("--drawer-poster-height", px(posterHeight));
    return {
      arrive: 0, inX: (posterInside.centerX - hinge.x) * scale,
      inY: artboardTop + posterInside.centerY * scale - galleryY,
      inScale: rotatedWidth / posterHeight, turnScale: rotatedWidth / posterHeight,
      lift: 16, orientation: posterInside.orientationDegrees, riseY: riseY - galleryY, drop,
    };
  }

  let geometry = measureDrawer();
  const { score, renderAt } = compose(stage, () => geometry, (progress) => {
    stage.toggleAttribute("data-memory-pocket", progress < pocketClearAt);
  });
  const resize = new ResizeObserver(() => {
    geometry = measureDrawer();
    renderAt(score.progress());
  });
  resize.observe(stage);
  return {
    score, renderAt, from: sealedAt, opened: flapOpenedAt, to: drawerSettledAt,
    dispose() {
      resize.disconnect();
      score.kill();
      for (const property of [...layoutProperties, ...scoreProperties, "--drawer-poster-height"]) stage.style.removeProperty(property);
      stage.removeAttribute("data-memory-pocket");
    },
  };
}

type MemoryOpening = { open: () => void; replay: () => void };

export function useMemoryOpening(section: RefObject<HTMLElement | null>, enabled: boolean) {
  const control = useRef<MemoryOpening | undefined>(undefined);

  useGSAP(() => {
    const root = section.current;
    const stage = root?.querySelector<HTMLElement>("[data-memory-stage]");
    const scene = root?.querySelector<HTMLElement>("[data-memory-scene]");
    const heading = root?.querySelector<HTMLElement>("[data-memory-heading] h2");
    if (!enabled || !root || !stage || !scene || !heading) return;
    const interactive = root.querySelectorAll<HTMLElement>("[data-memory-interactive]");
    const release = () => {
      for (const element of interactive) element.inert = false;
      for (const property of layoutProperties) scene.style.removeProperty(property);
      for (const property of scoreProperties) stage.style.removeProperty(property);
      root.removeAttribute("data-memory-settled");
      root.removeAttribute("data-memory-sealed");
      root.removeAttribute("data-memory-pocket");
      delete root.dataset.mode;
    };
    const media = gsap.matchMedia();

    // The handler runs while any condition matches, so "always" keeps the tap layout in play.
    media.add({ always: "all", scrollMode: scrollScoreQuery, reduced: "(prefers-reduced-motion: reduce)" }, (context) => {
      const { scrollMode = false, reduced = false } = context.conditions ?? {};
      root.dataset.mode = scrollMode ? "scroll" : "tap";
      let geometry = measure(root, scrollMode);
      if (!geometry) { release(); return; }
      const current = () => geometry as Geometry;

      let settled: boolean | undefined;
      let handoff = false;
      const sync = (progress: number) => {
        root.toggleAttribute("data-memory-sealed", progress <= sealedAt + .005);
        root.toggleAttribute("data-memory-pocket", progress < pocketClearAt);
        const ready = progress >= gallerySettledAt;
        if (settled === ready) return;
        settled = ready;
        if (!ready && Array.from(interactive).some((element) => element.contains(document.activeElement))) {
          heading.focus({ preventScroll: true });
        }
        for (const element of interactive) element.inert = !ready;
        root.toggleAttribute("data-memory-settled", ready);
        if (ready && handoff) {
          const focus = document.activeElement;
          if (focus === document.body || focus === heading || focus?.matches("[data-memory-opener]")) {
            root.querySelector<HTMLElement>("[data-memory-gallery]")?.focus({ preventScroll: true });
          }
          handoff = false;
        }
      };
      const { score, renderAt } = compose(stage, current, sync, scrollMode ? "scroll" : "tap");
      const remeasure = () => { geometry = measure(root, scrollMode) ?? geometry; };
      let playback: gsap.core.Tween | undefined;
      let replayOrigin: number | undefined;
      const scrollPose = { progress: 0 };
      const seek = gsap.quickTo(scrollPose, "progress", {
        duration: .32, ease: "power2.out", onUpdate: () => score.progress(scrollPose.progress),
      });
      const play = (delay = 0) => {
        playback?.kill();
        if (reduced) { score.progress(1); replayOrigin = undefined; return; }
        playback = gsap.to(score, {
          progress: 1, duration: 3.45 * (1 - score.progress()), delay, ease: "none",
          onComplete: () => { playback = undefined; replayOrigin = undefined; },
        });
      };

      control.current = {
        open: () => {
          handoff = true;
          play();
        },
        replay: () => {
          playback?.kill();
          seek.tween.pause();
          remeasure();
          handoff = true;
          if (scrollMode) {
            replayOrigin = window.scrollY;
          }
          renderAt(sealedAt);
          if (scrollMode) play(.28);
          else root.querySelector<HTMLButtonElement>("[data-memory-opener]")?.focus({ preventScroll: true });
        },
      };

      let trigger: ScrollTrigger | undefined;
      let interruptReplay: (() => void) | undefined;
      if (scrollMode) {
        const archiveTop = () => root.getBoundingClientRect().top + window.scrollY;
        const followScroll = ({ progress }: ScrollTrigger) => {
          if (replayOrigin === undefined) seek(memoryScrollPace(progress), score.progress());
        };
        trigger = ScrollTrigger.create({
          id: "memora-sealed-memory",
          trigger: root,
          start: archiveTop,
          end: () => archiveTop() + root.offsetHeight - stage.offsetHeight,
          onUpdate: followScroll,
          onRefresh: followScroll,
        });
        const scrollOwner = trigger;
        interruptReplay = () => {
          if (replayOrigin === undefined || Math.abs(window.scrollY - replayOrigin) < 3) return;
          replayOrigin = undefined;
          handoff = false;
          playback?.kill();
          playback = undefined;
          scrollOwner.update();
          followScroll(scrollOwner);
        };
        window.addEventListener("scroll", interruptReplay, { passive: true });
        seek.tween.pause();
        score.progress(memoryScrollPace(trigger.progress));
        requestScrollRefresh();
      } else {
        renderAt(sealedAt);
      }

      let refresh = 0;
      const resize = new ResizeObserver(() => {
        cancelAnimationFrame(refresh);
        refresh = requestAnimationFrame(() => {
          remeasure();
          renderAt(score.progress());
          if (trigger) requestScrollRefresh();
        });
      });
      resize.observe(scene);
      if (scrollMode) resize.observe(root);
      return () => {
        control.current = undefined;
        resize.disconnect();
        cancelAnimationFrame(refresh);
        if (interruptReplay) window.removeEventListener("scroll", interruptReplay);
        trigger?.kill();
        playback?.kill();
        seek.tween.kill();
        score.kill();
        release();
      };
    });
    return () => media.revert();
  }, { scope: section, dependencies: [enabled], revertOnUpdate: true });

  return control;
}
