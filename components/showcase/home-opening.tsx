"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { reducedMotionQuery } from "@/lib/motion";
import { acquireDialogScrollLock } from "@/lib/ui/use-dialog-scroll-lock";
import styles from "./home-opening.module.css";

const development = process.env.NODE_ENV === "development";
const assetWaitMs = 3000;
const ringImages = [
  "/showcase/gallery/aurelia-view.webp",
  "/showcase/gallery/nocturne-view.webp",
];
let playedInDocument = false;

// The streamed document can paint before React hydrates. Cover eligible visits before
// their first paint, and let the server-rendered Hero through if hydration stalls.
const openingBootstrap = `(() => {
  const cover = document.currentScript.parentElement;
  const entry = performance.getEntriesByType("navigation")[0];
  if (!entry || !["navigate", "reload"].includes(entry.type) || new URL(entry.name).pathname !== "/" ||
      location.pathname !== "/" || (location.hash && location.hash !== "#top") ||
      matchMedia(${JSON.stringify(reducedMotionQuery)}).matches) return;
  if (entry.type === "navigate" && document.referrer) {
    const referrer = new URL(document.referrer);
    if (referrer.origin === location.origin && referrer.pathname !== "/") return;
  }
  cover.hidden = false;
  const timer = setTimeout(() => { cover.hidden = true; }, ${development ? 4500 : 2200});
  cover.addEventListener("opening-claimed", () => { clearTimeout(timer); cover.hidden = true; }, { once: true });
})();`;

function letters(word: string) {
  return Array.from(word, (letter, index) => (
    <span className={styles.letter} key={index}><span data-opening-letter>{letter}</span></span>
  ));
}

export function HomeOpening() {
  const preflight = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLSpanElement>(null);
  const right = useRef<HTMLSpanElement>(null);
  const slot = useRef<HTMLSpanElement>(null);
  const aperture = useRef<HTMLDivElement>(null);
  const crop = useRef<HTMLDivElement>(null);
  const montage = useRef<HTMLDivElement>(null);
  const skip = useRef<() => void>(() => {});

  useGSAP(() => {
    const cover = preflight.current;
    const overlay = dialog.current;
    const background = paper.current;
    const first = left.current;
    const last = right.current;
    const center = slot.current;
    const windowMask = aperture.current;
    const farEdge = crop.current;
    const pictures = montage.current;
    const hero = overlay?.parentElement?.querySelector<HTMLElement>("[data-flagship-hero]");
    const stage = hero?.querySelector<HTMLElement>("[data-hero-stage]");
    const portrait = stage?.querySelector("img");
    const preference = matchMedia(reducedMotionQuery);
    if (!cover || cover.hidden || !hero || !stage || !portrait || !overlay || !background ||
      !first || !last || !center || !windowMask || !farEdge || !pictures || typeof overlay.showModal !== "function") return;

    const listeners = new AbortController();
    let closed = false;
    let releaseScroll: (() => void) | undefined;
    const animations: Animation[] = [];
    let frame = 0;
    let deadline = 0;

    function finish() {
      if (closed) return;
      closed = true;
      listeners.abort();
      cancelAnimationFrame(frame);
      clearTimeout(deadline);
      for (const animation of animations) animation.cancel();
      overlay?.querySelectorAll<HTMLElement>("[data-opening-letter]").forEach(letter => letter.style.removeProperty("visibility"));
      windowMask?.removeAttribute("style");
      farEdge?.removeAttribute("style");
      pictures?.removeAttribute("style");
      pictures?.replaceChildren();
      overlay?.close();
      releaseScroll?.();
      skip.current = () => {};
    }

    function skipIntro() {
      finish();
      document.getElementById("storefront-content")?.focus({ preventScroll: true });
    }

    // Strict Mode replays setup before this frame, so only the surviving mount claims the visit.
    frame = requestAnimationFrame(() => {
      const claimCover = () => cover.dispatchEvent(new Event("opening-claimed"));
      if (cover.hidden || playedInDocument || preference.matches || document.hidden || window.scrollY > 2 ||
        location.pathname !== "/" || (location.hash && location.hash !== "#top")) {
        claimCover();
        finish();
        return;
      }
      try {
        // Give native dialog focus to its title, leaving the first Tab for Skip intro.
        overlay.querySelector("[data-opening-title]")?.setAttribute("autofocus", "");
        overlay.showModal();
        releaseScroll = acquireDialogScrollLock();
      } catch { finish(); return; } finally { claimCover(); }
      playedInDocument = true;
      skip.current = skipIntro;
      const options = { signal: listeners.signal };
      overlay.addEventListener("cancel", (event) => { event.preventDefault(); skipIntro(); }, options);
      window.addEventListener("resize", finish, options);
      window.visualViewport?.addEventListener("resize", finish, options);
      window.addEventListener("pagehide", finish, options);
      window.addEventListener("popstate", finish, options);
      window.addEventListener("hashchange", finish, options);
      preference.addEventListener("change", finish, options);
      document.addEventListener("visibilitychange", () => { if (document.hidden) finish(); }, options);

      // The compositor keeps the opening moving even when hydration or
      // WebGL initialization occupies the main thread. Share a single clock.
      const now = () => Number(document.timeline.currentTime ?? performance.now());
      const start = now();
      const expo = gsap.parseEase("expo.inOut");
      const ease = CSS.supports("animation-timing-function", "linear(0, 1)")
        ? "linear(" + Array.from({ length: 65 }, (_, i) => expo(i / 64).toFixed(5)).join(",") + ")"
        : "cubic-bezier(.87,0,.13,1)";
      const move = (x: number, y = 0) => `translate3d(${x}px,${y}px,0)`;
      function animate(node: Element, frames: Keyframe[], at: number, duration: number, easing = ease) {
        const animation = node.animate(frames, { duration, easing, fill: "both" });
        animation.startTime = at;
        animations.push(animation);
        return animation;
      }
      const characters = overlay.querySelectorAll<HTMLElement>("[data-opening-letter]");
      characters.forEach((letter, index) => {
        letter.style.visibility = "visible";
        animate(letter, [{ transform: "translateY(100%)" }, { transform: "translateY(0%)" }], start + index * 25, 1250);
      });

      const rings = ringImages.map((src) => {
        const img = new Image();
        img.className = styles.ring;
        img.alt = "";
        img.src = src;
        return img;
      });
      const readyRings = new Set<HTMLImageElement>();
      const ready = rings.map((img) => img.decode().then(() => readyRings.add(img), () => undefined));
      let heroReady = false;
      const heroImage = portrait.decode().then(() => {
        heroReady = Boolean(portrait.currentSrc && !portrait.closest("[data-hero-fallback]"));
      }, () => undefined);
      const typography = getComputedStyle(first);
      const font = document.fonts.load(`${typography.fontWeight} ${typography.fontSize} ${typography.fontFamily}`, "MEMORA");
      const assets = Promise.allSettled([...ready, heroImage, font]);
      const budget = new Promise<void>((resolve) => { deadline = window.setTimeout(resolve, assetWaitMs); });

      void Promise.race([assets, budget]).then(async () => {
        if (closed) return;
        if (!heroReady || !portrait.naturalWidth || !document.fonts.check(
          `${typography.fontWeight} ${typography.fontSize} ${typography.fontFamily}`, "MEMORA")) { finish(); return; }

        // Copy the real media box, including its stage overlays and selected picture source.
        // The replica exists only within the aperture and uses the original responsive CSS.
        const replica = stage.cloneNode(true) as HTMLElement;
        replica.removeAttribute("data-hero-stage");
        const picture = replica.querySelector("picture");
        const photo = picture?.querySelector("img");
        if (!picture || !photo) { finish(); return; }
        picture.querySelectorAll("source").forEach((source) => source.remove());
        photo.src = portrait.currentSrc;
        await Promise.race([photo.decode().catch(finish), budget]);
        if (closed || !photo.complete || !photo.naturalWidth) { finish(); return; }
        clearTimeout(deadline);

        const bounds = stage.getBoundingClientRect();
        const glyph = center.getBoundingClientRect();
        if (!bounds.width || !bounds.height || !glyph.width) { finish(); return; }
        const chromeBottom = Math.max(bounds.top, ...["[data-nav-state]", "[data-lunar-marquee]"].map((selector) => {
          const element = document.querySelector(selector);
          return element && getComputedStyle(element).visibility === "visible" ? element.getBoundingClientRect().bottom : 0;
        }));
        const destination = new DOMRect(bounds.left, chromeBottom, bounds.width, bounds.bottom - chromeBottom);
        if (destination.height <= 0) { finish(); return; }

        const em = parseFloat(typography.fontSize);
        const width = glyph.width + .34 * em;
        const height = .79 * em;
        const leftEdge = glyph.left + (glyph.width - width) / 2;
        const topEdge = glyph.top + (glyph.height - height) / 2;
        const scale = Math.max(width / bounds.width, height / bounds.height) * 1.34;
        const focusX = bounds.width > 900 ? .73 : .55;
        const photoX = gsap.utils.clamp(width - bounds.width * scale, 0, width / 2 - bounds.width * scale * focusX);
        const photoY = gsap.utils.clamp(height - bounds.height * scale, 0, height / 2 - bounds.height * scale * .38);
        const available = rings.filter((img) => readyRings.has(img));
        pictures.append(replica, ...available.toReversed());
        const content = hero.querySelectorAll("[data-hero-opening-content]");
        const headline = hero.querySelectorAll("[data-hero-line]");

        Object.assign(replica.style, {
          inset: "auto", top: "0", left: "0", width: bounds.width + "px", height: bounds.height + "px",
          translate: "none", transformOrigin: "0 0",
        });
        // Opposing translations open the crop without relayout or scaling the rings.
        const gap = (width - glyph.width) / 2;
        const dx = destination.width - width;
        const dy = destination.height - height;
        for (const img of available) Object.assign(img.style, { width: width + "px", height: height + "px" });
        Object.assign(windowMask.style, {
          width: destination.width + "px", height: destination.height + "px", visibility: "visible",
        });
        const open = Math.max(start + 1375, now());
        const expand = open + 1705;
        function slide(node: HTMLElement, from: string, hold: string, to: string, delay = 140) {
          // Overlapping transform effects on one element prevent compositor playback.
          const duration = expand + 1620 - open - delay;
          animate(node, [
            { transform: from, easing: ease },
            { transform: hold, offset: (850 - delay) / duration },
            { transform: hold, offset: (expand - open - delay) / duration, easing: ease },
            { transform: to },
          ], open + delay, duration, "linear");
        }
        const exit = center.children[0].animate([{ transform: "translateY(0%)" }, { transform: "translateY(-100%)" }],
          { duration: 260, easing: ease, fill: "forwards" });
        exit.startTime = open;
        animations.push(exit);
        slide(first, move(0), move(-gap), move(-gap + destination.left - leftEdge - .12 * em), 0);
        slide(last, move(0), move(gap), move(gap + destination.right - leftEdge - width + .12 * em), 0);
        slide(windowMask, move(leftEdge + width / 2, topEdge), move(leftEdge, topEdge), move(destination.x, destination.y));
        slide(farEdge, move(-destination.width, -dy), move(-dx, -dy), move(0));
        slide(pictures, move(dx + width / 2, dy), move(dx, dy), move(0));
        const fade = [{ opacity: 1 }, { opacity: 0 }];
        available.forEach((img, i) => animate(img, fade, open + 1000 + i * 500, 180, "ease-in-out"));
        animate(replica, [
          { transform: move(photoX, photoY) + ` scale(${scale})` },
          { transform: move(0, bounds.top - destination.top) + " scale(1)" },
        ], expand, 1620);
        animate(background, fade, expand + 1120, 380, "ease-in-out");
        for (const el of [windowMask, overlay.querySelector("button")!]) animate(el, fade, expand + 1620, 180, "linear");
        const reveal = (node: Element, from: string, delay: number, duration: number) => animate(node, [
          { transform: `translateY(${from})`, opacity: 0 },
          { transform: "translateY(0)", opacity: 1 },
        ], expand + delay, duration, "cubic-bezier(.215,.61,.355,1)");
        headline.forEach(el => reveal(el, "42%", 1400, 880));
        content.forEach(el => reveal(el, "14px", 1590, 740));
        const final = animations[animations.length - 1];
        final.onfinish = finish;
      }).catch(finish);
    });

    return finish;
  }, { scope: dialog });

  return <>
    {/* The parser runs this script on initial HTML. Client insertion leaves it inert. */}
    <div ref={preflight} className={styles.preflight} aria-hidden hidden suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: `<script>${openingBootstrap}</script>` }} />
    <dialog ref={dialog} className={styles.opening} data-home-opening aria-label="Memora introduction">
      <span className="sr-only" tabIndex={-1} data-opening-title>Memora introduction</span>
      <div ref={paper} className={styles.paper} aria-hidden />
      <div className={styles.wordmark} aria-hidden>
        <div className={styles.word}>
          <span ref={left} className={styles.group}>{letters("MEM")}</span>
          <span ref={slot} className={styles.letter}><span data-opening-letter>O</span></span>
          <span ref={right} className={styles.group}>{letters("RA")}</span>
        </div>
      </div>
      <div ref={aperture} className={styles.aperture} data-opening-aperture aria-hidden>
        <div ref={crop} className={styles.crop}><div ref={montage} className={styles.montage} /></div>
      </div>
      <button type="button" className={styles.skip} onClick={() => skip.current()}>Skip intro</button>
    </dialog>
  </>;
}
