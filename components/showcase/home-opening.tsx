"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { reducedMotionQuery } from "@/lib/motion";
import { acquireDialogScrollLock } from "@/lib/ui/use-dialog-scroll-lock";
import styles from "./home-opening.module.css";

const sessionKey = "memora:home-opening:v1";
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
  const preview = ${development} && new URLSearchParams(location.search).get("intro") === "1";
  if (!entry || (!preview && entry.type !== "navigate") || new URL(entry.name).pathname !== "/" ||
      location.pathname !== "/" || (location.hash && location.hash !== "#top") ||
      document.hidden || matchMedia(${JSON.stringify(reducedMotionQuery)}).matches ||
      (!preview && document.referrer && new URL(document.referrer).origin === location.origin)) return;
  try { if (!preview && sessionStorage.getItem(${JSON.stringify(sessionKey)})) return; } catch {}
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
  const skip = useRef<() => void>(() => {});

  useGSAP(() => {
    const cover = preflight.current;
    const overlay = dialog.current;
    const background = paper.current;
    const first = left.current;
    const last = right.current;
    const center = slot.current;
    const windowMask = aperture.current;
    const hero = overlay?.parentElement?.querySelector<HTMLElement>("[data-flagship-hero]");
    const stage = hero?.querySelector<HTMLElement>("[data-hero-stage]");
    const portrait = stage?.querySelector("img");
    const preference = matchMedia(reducedMotionQuery);
    const entry = performance.getEntriesByType("navigation")[0];
    const preview = development && Boolean(entry && new URL(entry.name).pathname === "/" &&
      new URL(entry.name).searchParams.get("intro") === "1" && new URLSearchParams(location.search).get("intro") === "1");
    if (!cover || (cover.hidden && !preview) || !hero || !stage || !portrait || !overlay || !background ||
      !first || !last || !center || !windowMask || typeof overlay.showModal !== "function") return;

    const listeners = new AbortController();
    let closed = false;
    let releaseScroll: (() => void) | undefined;
    let animation: gsap.Context | undefined;
    let frame = 0;
    let deadline = 0;

    function finish() {
      if (closed) return;
      closed = true;
      listeners.abort();
      cancelAnimationFrame(frame);
      clearTimeout(deadline);
      animation?.revert();
      windowMask?.replaceChildren();
      overlay?.close();
      releaseScroll?.();
      skip.current = () => {};
    }

    function rememberOpening() {
      if (preview) return;
      try { sessionStorage.setItem(sessionKey, "seen"); } catch { /* A reload still bypasses the opening. */ }
    }

    function skipIntro() {
      rememberOpening();
      finish();
      document.getElementById("storefront-content")?.focus({ preventScroll: true });
    }

    // Strict Mode replays setup before this frame, so only the surviving mount claims the visit.
    frame = requestAnimationFrame(() => {
      const claimCover = () => cover.dispatchEvent(new Event("opening-claimed"));
      if ((cover.hidden && !preview) || playedInDocument || preference.matches || document.hidden || window.scrollY > 2 ||
        location.pathname !== "/" || (location.hash && location.hash !== "#top")) {
        claimCover();
        finish();
        return;
      }
      try {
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

      const characters = overlay.querySelectorAll("[data-opening-letter]");
      const scope = gsap.context(() => {}, overlay);
      animation = scope;
      const timeline = scope.add(() => {
        gsap.set(characters, { y: 0, yPercent: 100 });
        return gsap.timeline({ defaults: { ease: "expo.inOut" } })
          .addLabel("brandReveal", 0)
          .to(characters, { yPercent: 0, duration: 1.25, stagger: .025 }, "brandReveal");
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
        windowMask.append(replica, ...available.toReversed());
        const content = hero.querySelectorAll("[data-hero-opening-content]");
        const headline = hero.querySelectorAll("[data-hero-line]");

        scope.add(() => {
          gsap.set(replica, { inset: "auto", top: 0, left: 0, width: bounds.width, height: bounds.height, autoRound: false,
            translate: "none", transformOrigin: "0 0", x: photoX, y: photoY, scale });
          gsap.set(windowMask, { x: leftEdge, y: topEdge, width, height, autoRound: false, clipPath: "inset(0 50% 0 50%)" });

          timeline.addLabel("apertureOpen", 1.375)
            .to(center.children, { yPercent: -100, duration: .26 }, "apertureOpen")
            .to(center, { width, duration: .85 }, "apertureOpen")
            .set(windowMask, { visibility: "visible" }, "apertureOpen+=0.14")
            .to(windowMask, { clipPath: "inset(0 0% 0 0%)", duration: .71 }, "apertureOpen+=0.14")
            .addLabel("imageMontage", 2.375);

          if (available.length) {
            timeline.to(available, { opacity: 0, duration: .08, stagger: .5, ease: "none" }, "imageMontage");
          }

          timeline.addLabel("heroExpand", 3.08)
            .to(windowMask, { x: destination.x, y: destination.y, width: destination.width, height: destination.height,
              duration: 1.62, autoRound: false }, "heroExpand")
            .to(replica, { x: 0, y: bounds.top - destination.top, scale: 1, duration: 1.62 }, "heroExpand")
            .to(first, { x: destination.left - leftEdge - .12 * em, duration: 1.62 }, "heroExpand")
            .to(last, { x: destination.right - leftEdge - width + .12 * em, duration: 1.62 }, "heroExpand")
            .to(background, { opacity: 0, duration: .38, ease: "power2.inOut" }, "heroExpand+=1.12")
            .addLabel("heroContentReveal", 4.54)
            .from(headline, { yPercent: 23, opacity: 0, stagger: .045, duration: .46, ease: "expo.out" }, "heroContentReveal")
            .from(content, { y: 9, opacity: 0, stagger: .045, duration: .44, ease: "expo.out" }, "heroContentReveal+=0.055")
            .to(windowMask, { opacity: 0, duration: .18, ease: "none" }, "heroExpand+=1.62")
            .to(overlay.querySelector("button"), { opacity: 0, duration: .18 }, "heroExpand+=1.62")
            .addLabel("complete");
          timeline.eventCallback("onComplete", () => {
            rememberOpening();
            finish();
          });
          timeline.play();
        });
      }).catch(finish);
    });

    return finish;
  }, { scope: dialog });

  return <>
    {/* The parser runs this script on initial HTML. Client insertion leaves it inert. */}
    <div ref={preflight} className={styles.preflight} aria-hidden hidden suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: `<script>${openingBootstrap}</script>` }} />
    <dialog ref={dialog} className={styles.opening} data-home-opening aria-label="Memora introduction">
      <div ref={paper} className={styles.paper} aria-hidden />
      <div className={styles.wordmark} aria-hidden>
        <div className={styles.word}>
          <span ref={left} className={styles.group}>{letters("MEM")}</span>
          <span ref={slot} className={styles.letter}><span data-opening-letter>O</span></span>
          <span ref={right} className={styles.group}>{letters("RA")}</span>
        </div>
      </div>
      <div ref={aperture} className={styles.aperture} data-opening-aperture aria-hidden />
      <button type="button" className={styles.skip} onClick={() => skip.current()}>Skip intro</button>
    </dialog>
  </>;
}
