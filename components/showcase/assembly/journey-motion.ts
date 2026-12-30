import { gsap, requestScrollRefresh } from "@/lib/gsap-setup";
import {
  restorePageScroll,
  scrollToUserPosition,
} from "@/components/landing/lenis-scroll-bridge";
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
const promptKeystrokes = Array.from(promptText).reduce<number[]>(
  (times, letter, index) => {
    const previous = times[index - 1] ?? 300;
    times.push(previous + (letter === " " ? 138 : 54 + (index % 4) * 13));
    return times;
  },
  [],
);

export function bindJourney(root: HTMLElement, motion: Journey) {
  const scene = root.parentElement!,
    marker = scene.querySelector<HTMLElement>("#capabilities")!;
  const gallery = scene.parentElement?.querySelector<HTMLElement>("#showroom");
  let galleryEntry = -1;
  function revealGallery(amount: number) {
    if (galleryEntry === amount) return;
    galleryEntry = amount;
    gallery?.style.setProperty("--delivery-gallery-entry", String(amount));
  }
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
    ease = gsap.parseEase("sine.inOut"),
    set = gsap.set;
  const E = (x: number, a: number, b: number) => ease(clamp((x - a) / (b - a)));
  let t = 0,
    last = -1,
    auto = false,
    age = 0,
    held = 0,
    active = -1,
    typed = -1,
    clock = 0,
    start = 0,
    length = 1,
    visible = false,
    down: number[] | null = null;
  const { drag } = motion,
    aim = { x: 0, y: 0 };
  scene.setAttribute("data-assembly-active", "");
  function measure() {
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
        if (!i) age = 0;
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
        age = 0;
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

  function paint() {
    const m = root.clientWidth <= 740 || root.clientWidth <= root.clientHeight;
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
      set(el, {
        left: x + "%",
        top: y + "%",
        xPercent: -50,
        yPercent: -50,
        x: (dx * v * root.clientWidth) / 100,
        y: (dy * v * root.clientHeight) / 100,
        opacity: w,
        scale: scale * (1 - 0.095 * Math.abs(v)),
        visibility: w ? "visible" : "hidden",
      });
    };
    shot("idea", 50, 43, 0, 0.12, 0, 36);
    shot("form", m ? 50 : 24, m ? 21 : 43, 0.121, 0.274, -29, 0);
    shot("stone", m ? 50 : 76, m ? 68 : 45, 0.291, 0.396, 23, 12);
    shot("touch", m ? 50 : 24, m ? 21 : 43, 0.402, 0.527, -20, -12);
    shot("portal", 50, 50, 0.524, 0.648, 0, 0, 0.64 + 2.1 * E(t, 0.563, 0.65));
    shot("voice", m ? 50 : 76, m ? 68 : 44, 0.697, 0.872, 26, -12);
    shot("text", m ? 50 : 23, m ? 21 : 43, 0.89, 1.055, -20, 8);
    shot("pack", m ? 50 : 18, m ? 19 : 41, 1.175, 1.383, 0, -8);
    shot("ship", 50, m ? 19 : 20, 1.398, 1.777, 0, -16);
    const thru = E(t, 0.535, 0.593) * (1 - E(t, 0.674, 0.733));
    poster.style.visibility = thru > 0.1 ? "hidden" : "visible";
    set($("veil"), { opacity: E(t, 0.547, 0.676) * (1 - E(t, 1.01, 1.205)) });
    set($("hem"), {
      xPercent: 9 * Math.cos(t * 11),
      yPercent: 10 * Math.sin(t * 13) + 130 * thru + 120 * E(t, 1.008, 1.096),
      opacity: (1 - thru) * (1 - E(t, 1.008, 1.096)),
    });
    set($("blue"), {
      opacity:
        E(t, 0.25, 0.361) * (1 - E(t, 0.365, 0.461)) +
        E(t, 0.586, 0.738) * (1 - E(t, 0.835, 0.97)),
    });
    set($("stage"), {
      opacity: E(t, 0.072, 0.118) * (1 - E(t, 1.768, 1.798)),
    });

    set($("collection-tone"), { opacity: E(t, 1.69, 1.79) });
    set($("rule"), { scaleX: 0.025 + (0.975 * t) / finish });
    $("cue").textContent =
      t < 0.1 || t > 1.02
        ? t > finish - 0.002
          ? "Ready for delivery"
          : "Scroll ↓"
        : "↔ Rotate";
  }

  function tick(time: number, delta: number) {
    if (document.hidden) return;
    if (
      auto &&
      Math.abs(scrollY - start - (length * target) / finish) > 80 &&
      target > 0.001
    )
      pause();
    const dt = Math.min(delta, 80);
    const raw = (scrollY - start) / length;
    if (!auto && (raw < -0.14 || raw > 1.16)) {
      if (visible) {
        visible = false;
        reset();
      }
      revealGallery(raw > 1 ? 1 : 0);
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
    // Keep typing tied to the visible prompt instead of skipping letters on a scroll seek.
    if (t < 0.12 && raw >= -0.01) age += dt;
    else if (t >= 0.14 || raw < -0.01) age = 0;
    revealGallery(E(t, 1.773, 1.817));
    if (!down && performance.now() - held > 1850) reset();
    const k = 1 - Math.exp(-dt / (down ? 66 : 350));
    drag.x += (aim.x - drag.x) * k;
    drag.y += (aim.y - drag.y) * k;
    const n = promptKeystrokes.findLastIndex((mark) => age >= mark) + 1;
    if (n !== typed) {
      typed = n;
      $("prompt").textContent = promptText.slice(0, n);
      $("prompt").toggleAttribute("data-typed", n === promptText.length);
    }
    if (!down && Math.abs(dest - t) > 0.006) reset();
    const changed = Math.abs(t - last) > 0.000008;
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
    gallery?.style.removeProperty("--delivery-gallery-entry");
    requestScrollRefresh();
  };
}
