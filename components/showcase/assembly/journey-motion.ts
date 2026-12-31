import { gsap, requestScrollRefresh } from "@/lib/gsap-setup";
import {
  restorePageScroll,
  scrollToUserPosition,
} from "@/components/landing/lenis-scroll-bridge";
import { curtainTravel } from "../silk-fold";

export const finish = 1.82;
export type Journey = {
  t: number;
  drag: { x: number; y: number };
  invalidate?: () => void;
};
export const stages = [
  ["Prompt", 0],
  ["Shape", 0.208],
  ["Gem", 0.37],
  ["Print", 0.489],
  ["Sound", 0.821],
  ["Text", 0.993],
  ["Box", 1.297],
  ["Ship", 1.553],
] as const;
export const promptText = "A soft square signet with a tapered band.";

export function bindJourney(root: HTMLElement, motion: Journey) {
  const scene = root.parentElement!,
    marker = scene.querySelector<HTMLElement>("#capabilities")!;
  const parts = new Map(
    Array.from(
      root.querySelectorAll<HTMLElement>("[data-part]"),
      (el) => [el.dataset.part!, el] as const,
    ),
  );
  const $ = (name: string) => parts.get(name)!;
  const stage = $("stage"),
    poster = $("poster"),
    play = $("play"),
    tabs = Array.from(root.querySelectorAll("nav button"));
  const clamp = gsap.utils.clamp(0, 1),
    ease = gsap.parseEase("sine.inOut");
  const E = (x: number, a: number, b: number) => ease(clamp((x - a) / (b - a)));
  let t = 0,
    last = -1,
    auto = false,
    lift = 0,
    held = 0,
    active = -1,
    typed = -1,
    clock = 0,
    start = 0,
    frameWidth = 0,
    frameHeight = 0,
    length = 1,
    visible = false,
    down: number[] | null = null;
  const { drag } = motion,
    aim = { x: 0, y: 0 };
  $("prompt").textContent = "";
  scene.setAttribute("data-assembly-active", "");
  function measure() {
    frameWidth = root.clientWidth;
    frameHeight = root.clientHeight;
    start =
      scene.getBoundingClientRect().top +
      scrollY +
      marker.offsetTop -
      (scene.hasAttribute("data-curtain-active")
        ? parseFloat(getComputedStyle(marker).scrollMarginTop)
        : 0);
    length = Math.max(
      1,
      scene.getBoundingClientRect().bottom +
        scrollY -
        root.offsetHeight -
        start,
    );
    last = -1;
  }
  measure();
  const resize = new ResizeObserver(measure);
  resize.observe(scene);
  resize.observe(root);
  requestScrollRefresh();
  const events = new AbortController(),
    opts = { signal: events.signal };
  // Reading scrollY after the hero writes its clip path forces synchronous
  // style resolution on every GSAP tick. Sample once at native scroll time.
  let pageY = window.scrollY;
  window.addEventListener("scroll", () => { pageY = window.scrollY; }, { ...opts, passive: true });
  function pause() {
    auto = false;
    play.textContent = t > finish - 0.002 ? "Replay ↺" : "Play ↗";
  }
  function reset() {
    if (!down) drag.x -= Math.round(drag.x / (2 * Math.PI)) * 2 * Math.PI;
    aim.x = aim.y = 0;
  }
  tabs.forEach((b, i) =>
    b.addEventListener(
      "click",
      () => {
        pause();
        reset();
        scrollToUserPosition(start + (length * stages[i][1]) / finish);
      },
      opts,
    ),
  );
  let target = 0;
  play.addEventListener(
    "click",
    () => {
      if (auto) return pause();
      reset();
      target = t > finish - 0.002 ? 0 : t;
      if (!target) {
        t = 0;
      }
      auto = true;
      play.textContent = "Pause Ⅱ";
    },
    opts,
  );
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (auto && !root.contains(e.target as Node)) pause();
    },
    opts,
  );
  const interrupt = () => {
    if (auto) pause();
    if (visible) reset();
  };
  window.addEventListener("wheel", interrupt, { ...opts, passive: true });
  window.addEventListener(
    "touchstart",
    (e) => {
      if (!play.contains(e.target as Node)) interrupt();
    },
    { ...opts, passive: true },
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        [
          "PageDown",
          "PageUp",
          "ArrowDown",
          "ArrowUp",
          "Home",
          "End",
          " ",
        ].includes(e.key)
      )
        interrupt();
    },
    opts,
  );
  stage.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") reset();
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        pause();
        aim.x += (e.key === "ArrowRight" ? 1 : -1) * 0.38;
        held = performance.now();
      }
    },
    opts,
  );
  stage.addEventListener(
    "pointerdown",
    (e) => {
      if (t > 1.02 || t < 0.1 || (t > 0.526 && t < 0.713)) return;
      pause();
      down = [e.clientX, e.clientY, drag.x, drag.y];
      stage.setPointerCapture(e.pointerId);
    },
    opts,
  );
  stage.addEventListener(
    "pointermove",
    (e) => {
      if (!down) return;
      aim.x =
        down[2] +
        ((e.clientX - down[0]) * 6) / Math.min(innerWidth, innerHeight);
      aim.y = gsap.utils.clamp(
        -1.28,
        1.28,
        down[3] + (e.clientY - down[1]) * 0.006,
      );
    },
    opts,
  );
  stage.addEventListener(
    "lostpointercapture",
    () => {
      held = performance.now();
      const turns = Math.round(drag.x / (2 * Math.PI)) * 2 * Math.PI;
      aim.x -= turns;
      drag.x -= turns;
      down = null;
    },
    opts,
  );
  stage.addEventListener("dblclick", reset, opts);

  function paint(liftOnly = false) {
    const m = frameWidth <= 740 || frameWidth <= frameHeight;
    const i = [0, 0.132, 0.286, 0.403, 0.627, 0.886, 1.12, 1.4].findLastIndex(
      (k) => t >= k,
    );
    if (i !== active) {
      tabs.forEach((b, j) => b.setAttribute("aria-current", String(i === j)));
      poster.dataset.frame = String(i);
      active = i;
    }
    const shot = (
      id: string,
      x: number,
      y: number,
      from: number,
      until: number,
      dx: number,
      dy: number,
      scale = 1,
    ) => {
      const a = from === 0 ? 1 : E(t, from, from + 0.039),
        b = until === finish ? 0 : E(t, until - 0.037, until);
      const w = a * (1 - b),
        v = (1 - a - b) * 0.27;
      const el = $(id);
      if (!w && el.style.visibility === "hidden") return;
      // Keep layout coordinates fixed. The scroll ticker only updates
      // composited transforms and opacity, without creating per-frame tweens.
      el.style.visibility = w ? "visible" : "hidden";
      if (!w) return;
      const moveX = ((x + dx * v) * frameWidth) / 100;
      const moveY = ((y + dy * v) * frameHeight) / 100;
      el.style.transform = `translate3d(${moveX}px,${moveY}px,0) translate(-50%,-50%) scale(${scale * (1 - .095 * Math.abs(v))})`;
      el.style.opacity = String(w);
    };
    // Let the field ride just below the moving hem until it reaches its resting position.
    const entryY = scene.hasAttribute("data-curtain-active") ? 71 : 15;
    shot("idea", 50, 43 + (entryY - 43) * (1 - E(lift, 0.33, 0.89)), 0, 0.12, 0, 36);
    if (liftOnly) return;
    shot("form", m ? 50 : 24, m ? 21 : 43, 0.121, 0.274, -29, 0);
    shot("stone", m ? 50 : 76, m ? 68 : 45, 0.291, 0.396, 23, 12);
    shot("touch", m ? 50 : 24, m ? 21 : 43, 0.402, 0.527, -20, -12);
    shot("portal", 50, 50, 0.524, 0.648, 0, 0, 0.64 + 2.1 * E(t, 0.563, 0.65));
    shot("voice", m ? 50 : 76, m ? 68 : 44, 0.697, 0.872, 26, -12);
    shot("text", m ? 50 : 23, m ? 21 : 43, 0.89, 1.031, -20, 8);
    shot("pack", m ? 50 : 18, m ? 19 : 41, 1.175, 1.383, 0, -8);
    const departure = E(t, 1.635, 1.778);
    shot("ship", 50, (m ? 19 : 20) - 3 * departure, 1.398, finish, 0, 0);
    if (t > 1.62) $("ship").style.opacity = String(1 - departure);
    const thru = E(t, 0.535, 0.593) * (1 - E(t, 0.674, 0.733));
    poster.style.visibility = thru > 0.1 ? "hidden" : "visible";
    $("veil").style.opacity = String(E(t, .547, .676) * (1 - E(t, 1.01, 1.205)));
    const satin = $("satin").style;
    satin.opacity = String(E(t, 1.009, 1.067) * (1 - E(t, 1.143, 1.228)));
    satin.transform = `translate3d(${5 - 10 * E(t, 1.005, 1.24)}%,0,0)`;
    const hem = $("hem").style;
    const retire = E(t, 1.008, 1.096);
    hem.opacity = String(E(lift, .52, .9) * (1 - thru) * (1 - retire));
    if (retire < 1) {
      const y = 10 * Math.sin(t * 13) + 130 * thru + 120 * retire;
      hem.transform = `translate3d(${9 * Math.cos(t * 11)}%,${y}%,0)`;
    }
    $("blue").style.opacity = String(
      E(t, .25, .361) * (1 - E(t, .365, .461)) +
      E(t, .586, .738) * (1 - E(t, .835, .97))
    );
    stage.style.opacity = String(E(t, .072, .118) * (1 - E(t, 1.708, 1.75)));
    $("collection-tone").style.opacity = String(E(t, 1.615, 1.735));
    $("rule").style.transform = `scaleX(${.025 + (.975 * t) / finish})`;
    const cue =
      t < 0.1 || t > 1.02
        ? t > finish - 0.002
          ? "Ready for delivery"
          : "Scroll ↓"
        : "↔ Rotate";
    if ($("cue").textContent !== cue) $("cue").textContent = cue;
  }

  function tick(time: number, delta: number) {
    if (document.hidden) return;
    if (
      auto &&
      Math.abs(pageY - start - (length * target) / finish) > 80 &&
      target > 0.001
    )
      pause();
    const dt = Math.min(delta, 80);
    const raw = (pageY - start) / length;
    if (!auto && (raw < -0.14 || raw > 1.16)) {
      if (visible) {
        visible = false;
        reset();
      }
      return;
    }
    visible = true;

    if (auto) {
      target = Math.min(finish, target + dt / 27800);
      restorePageScroll(start + (length * target) / finish);
      if (target >= finish) pause();
    }
    const dest = auto ? target : finish * clamp(raw);
    t += (dest - t) * (1 - Math.exp(-dt / 104));
    motion.t = t;
    // Sample the same eased fabric displacement as the hero, including reverse scroll.
    const previousLift = lift;
    lift = scene.hasAttribute("data-curtain-active")
      ? curtainTravel(Number(scene.style.getPropertyValue("--curtain-progress")))
      : clamp(1 + (pageY - start) / frameHeight);
    if (!down && performance.now() - held > 1850) reset();
    const k = 1 - Math.exp(-dt / (down ? 66 : 350));
    drag.x += (aim.x - drag.x) * k;
    drag.y += (aim.y - drag.y) * k;
    const typing = lift < 1 ? 0.62 * clamp((lift - 1 / 3) * 1.5)
      : 0.62 + 0.38 * clamp(dest / 0.068);
    const n = Math.ceil(typing * promptText.length);
    if (n !== typed) {
      typed = n;
      $("prompt").textContent = promptText.slice(0, n);
      $("prompt").toggleAttribute("data-typed", n === promptText.length);
    }
    if (!down && Math.abs(dest - t) > 0.006) reset();
    const changed = Math.abs(t - last) > 0.000008;
    // The reveal only moves the prompt. The hidden ring needs no GPU frame.
    if (!changed && previousLift !== lift && t < 0.12) paint(true);
    if (changed) {
      last = t;
      paint();
      stage.style.cursor = t > 1.02 ? "default" : "grab";
      if (
        !auto &&
        play.textContent !== (t > finish - 0.002 ? "Replay ↺" : "Play ↗")
      )
        pause();
    }
    if (
      changed ||
      down ||
      Math.abs(aim.x - drag.x) + Math.abs(aim.y - drag.y) > 0.001 ||
      (t > 0.075 && t < 1.366 && time - clock > 0.032)
    ) {
      motion.invalidate?.();
      clock = time;
    }
  }
  gsap.ticker.add(tick);
  return () => {
    events.abort();
    resize.disconnect();
    gsap.ticker.remove(tick);
    scene.removeAttribute("data-assembly-active");
    requestScrollRefresh();
  };
}
