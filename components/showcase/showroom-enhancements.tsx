"use client";

import { useRef, useState } from "react";
import { getImageProps } from "next/image";
import { ArrowUpRight } from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap-setup";
import type { PublishedExhibition } from "@/server/catalog/published-showroom";
import { sampleShowroom, showroomLayer, showroomLayouts, showroomScore } from "./showroom-score";
import styles from "./showroom.module.css";

const immersive = "(min-width: 64em) and (min-height: 40em) and (prefers-reduced-motion: no-preference)";

export function ShowroomExhibition({ exhibition, index }: { exhibition: PublishedExhibition; index: number }) {
  const { href, name, description, story, tone, image, mobile, journey, alt } = exhibition;
  const [recovery, setRecovery] = useState<{ image: string; attempt: number }>();
  const attempt = recovery?.image === image ? recovery?.attempt ?? 0 : 0;
  const artwork = image && getImageProps({ src: image, alt: alt ?? "", fill: true,
    sizes: "(max-width: 760px) 90vw, 55vw" }).props;
  const phone = mobile && getImageProps({ src: mobile, alt: "", fill: true, sizes: "90vw" }).props;
  const shared = journey && getImageProps({ src: journey, alt: "", fill: true, sizes: "(min-width: 1700px) 840px, 55vw" }).props;
  const number = String(index + 1).padStart(2, "0");

  return (
    <article className={styles.exhibition} data-showroom-exhibition data-tone={tone} data-featured={index === 0 || undefined}>
      <div className={styles.art} data-showroom-art>
        <div className={styles.artwork} data-showroom-image>
          {artwork && attempt < 2 ? <picture>
            {attempt === 0 && shared && <source media={immersive} srcSet={shared.srcSet} sizes={shared.sizes} />}
            {attempt === 0 && phone && <source media="(max-width: 760px)" srcSet={phone.srcSet} sizes={phone.sizes} />}
            <img {...artwork} alt={alt ?? ""} onError={() => image && setRecovery({ image, attempt: attempt + 1 })} />
          </picture> : <span className={styles.artFallback} aria-hidden="true" />}
        </div>
      </div>
      <div className={styles.label} data-showroom-overview inert>
        <div><h3>{name}</h3>{description && <p>{description}</p>}</div>
        <StorefrontLink href={href} className={styles.overviewLink} aria-label={`Explore ${name}`}>
          <ArrowUpRight size={20} aria-hidden />
        </StorefrontLink>
      </div>
      <div className={styles.story} data-showroom-story>
        <div className={styles.storyCopy}>
          <span className={styles.number} aria-hidden="true">{number}</span>
          <h3>{name}</h3>
          {description && <p className={styles.statement}>{description}</p>}
          {story && <p className={styles.description}>{story}</p>}
          <StorefrontLink href={href} className={styles.storyLink}>Explore {name}<ArrowUpRight size={18} aria-hidden /></StorefrontLink>
        </div>
      </div>
      <button type="button" className={styles.rail} inert data-showroom-rail aria-label={`Introduce ${name}`}>
        <span className={styles.number} aria-hidden="true">{number}</span>
        <span className={styles.railName}>{name}</span>
        <ArrowUpRight size={18} aria-hidden />
      </button>
    </article>
  );
}

export function ShowroomJourney() {
  const marker = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const gallery = marker.current?.parentElement;
    const section = gallery?.closest<HTMLElement>("#showroom");
    const headingLink = section?.querySelector<HTMLElement>("[data-showroom-primary]");
    if (!gallery || !section || !headingLink) return;
    const exhibits = Array.from(gallery.querySelectorAll<HTMLElement>("[data-showroom-exhibition]")).map((node) => ({
      node,
      overview: node.querySelector<HTMLElement>("[data-showroom-overview]")!,
      story: node.querySelector<HTMLElement>("[data-showroom-story]")!,
      rail: node.querySelector<HTMLButtonElement>("[data-showroom-rail]")!,
    }));
    const count = exhibits.length;
    if (!count) return;
    const media = gsap.matchMedia();
    let alignDirectAnchor = true;
    media.add(immersive, () => {
      const score = showroomScore(count);
      const hash = location.hash;
      const anchor = hash === "#showroom" || hash === "#atelier" ? document.querySelector(hash) : null;
      const anchorTop = anchor?.getBoundingClientRect().top;
      const alignAnchor = alignDirectAnchor && (window.scrollY === 0 ||
        (anchorTop !== undefined && anchorTop > -80 && anchorTop < 180));
      section.style.setProperty("--journey-run", `${score.travel}svh`);
      section.dataset.showroomJourney = "";
      const gap = parseFloat(getComputedStyle(gallery).columnGap);
      let layouts = showroomLayouts(count, gallery.clientWidth, gallery.clientHeight, gap);
      let previous = -1;
      let lastHold: number | undefined;
      let requested: number | undefined;

      function toggle(node: HTMLElement, enabled: boolean) {
        if (node.inert === !enabled) return;
        if (!enabled && node.contains(document.activeElement)) headingLink?.focus({ preventScroll: true });
        node.inert = !enabled;
      }

      function render(progress: number) {
        if (progress === previous) return;
        previous = progress;
        const { from, to, local, layout } = sampleShowroom(progress, score);
        section!.dataset.showroomProgress = progress.toFixed(4);
        const settled = from === to;
        if (settled && lastHold === to) return;
        lastHold = settled ? to : undefined;
        section!.dataset.showroomBeat = settled ? (to < 0 ? "overview" : String(to)) : "transition";
        exhibits.forEach(({ node, overview, story, rail }, index) => {
          let a = layouts[from + 1][index];
          let b = layouts[to + 1][index];
          let geometry = layout;
          if (from === -1 && to === 0 && count === 3) {
            // The two smaller bays separate sideways before growing to full height.
            const width = (layouts[0][1].width - gap) / 2;
            const midway = index ? { ...a, width, x: a.x + (index === 2 ? width + gap : 0) } : a;
            if (local < .45) { b = midway; geometry = showroomLayer(local, 0, .45); }
            else { a = midway; geometry = showroomLayer(local, .45, 1); }
          }
          const mix = (start: number, end: number) => start + (end - start) * geometry;
          const inOverview = settled ? Number(to < 0) : from < 0 ? 1 - showroomLayer(local, .08, .38) : 0;
          const storyLayer = (enter: number, exit: number) => settled ? Number(index === to)
            : index === from ? 1 - showroomLayer(local, exit, exit + .19)
              : index === to ? showroomLayer(local, enter, Math.min(1, enter + .22)) : 0;
          const storyAlpha = storyLayer(.64, .12);
          const railAlpha = settled ? Number(to >= 0 && index !== to) : index === to
            ? (from < 0 ? 0 : 1 - showroomLayer(local, .02, .28))
            : from < 0 || index === from ? showroomLayer(local, .57, .91) : 1;
          const artAlpha = settled ? Number(to < 0 || index === to) : index === to
            ? (from < 0 ? 1 : showroomLayer(local, .22, .66))
            : (from < 0 || index === from ? 1 - showroomLayer(local, .24, .77) : 0);
          const widthNow = mix(a.width, b.width), heightNow = mix(a.height, b.height);
          const desktopActiveWidth = layouts[to + 1][Math.max(0, to)].width * .49;
          const fromWidth = from < 0 ? layouts[0][index].width : layouts[from + 1][from].width * .49;
          const artWidth = settled && to < 0 ? widthNow : fromWidth + (desktopActiveWidth - fromWidth) * layout;
          const artHeight = from < 0 ? heightNow - (1 - layout * Number(to >= 0)) * 70 : heightNow;
          const properties = { x: `${mix(a.x, b.x)}px`, y: `${mix(a.y, b.y)}px`, width: `${widthNow}px`,
            height: `${heightNow}px`, "art-width": `${artWidth}px`, "art-height": `${artHeight}px`,
            "story-width": `${desktopActiveWidth}px`, "overview-alpha": inOverview, "story-alpha": storyAlpha,
            "statement-alpha": storyLayer(.71, .08), "description-alpha": storyLayer(.76, .04),
            "action-alpha": storyLayer(.82, 0), "rail-alpha": railAlpha, "art-alpha": artAlpha };
          for (const [key, value] of Object.entries(properties)) node.style.setProperty(`--${key}`, String(value));
          toggle(overview, settled && to < 0);
          toggle(story, settled && to === index);
          toggle(rail, railAlpha > .86 && widthNow >= 44);
        });
        if (requested !== undefined && settled && to === requested) {
          exhibits[requested].story.querySelector("a")?.focus({ preventScroll: true });
          requested = undefined;
        }
      }

      const measure = () => {
        layouts = showroomLayouts(count, gallery.clientWidth, gallery.clientHeight, parseFloat(getComputedStyle(gallery).columnGap));
        previous = -1;
        lastHold = undefined;
      };
      const trigger = ScrollTrigger.create({ id: "memora-gallery-journey", trigger: section,
        start: "top top", end: "bottom bottom", onUpdate: ({ progress }) => render(progress),
        onRefresh: ({ progress }) => { measure(); render(progress); } });
      render(trigger.progress);
      const resize = new ResizeObserver(() => { measure(); render(trigger.progress); });
      resize.observe(gallery);

      const activate = exhibits.map(({ rail }, index) => {
        const jump = () => {
          requested = index;
          window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * score.holds[index].destination, behavior: "instant" });
        };
        rail.addEventListener("click", jump);
        return () => rail.removeEventListener("click", jump);
      });
      const refresh = requestAnimationFrame(() => {
        if (alignAnchor && hash === location.hash) {
          anchor?.scrollIntoView({ behavior: "instant", block: "start" });
        }
        alignDirectAnchor = false;
        ScrollTrigger.refresh();
      });
      return () => {
        const wasInside = trigger.progress > .005 && trigger.progress < .995;
        const showOnExit = sampleShowroom(trigger.progress, score);
        cancelAnimationFrame(refresh);
        resize.disconnect();
        activate.forEach((remove) => remove());
        trigger.kill();
        delete section.dataset.showroomJourney;
        delete section.dataset.showroomBeat;
        delete section.dataset.showroomProgress;
        section.style.removeProperty("--journey-run");
        for (const { node, overview, story, rail } of exhibits) {
          node.removeAttribute("style");
          toggle(overview, false);
          toggle(story, true);
          toggle(rail, false);
        }
        if (wasInside && !matchMedia(immersive).matches) {
          const current = showOnExit.local < .5 ? showOnExit.from : showOnExit.to;
          requestAnimationFrame(() => {
            if (section.isConnected && !section.hasAttribute("data-showroom-journey")) {
              (current < 0 ? section : exhibits[current].node).scrollIntoView({ block: "start", behavior: "instant" });
            }
          });
        }
      };
    });
    return () => media.revert();
  }, { scope: marker });
  return <span ref={marker} hidden />;
}
