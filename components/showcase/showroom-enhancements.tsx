"use client";

import { useRef, useState } from "react";
import { getImageProps } from "next/image";
import { ArrowUpRight } from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { scrollToUserPosition } from "@/components/landing/lenis-scroll-bridge";
import { CustomEase, gsap, requestScrollRefresh, ScrollTrigger, useGSAP } from "@/lib/gsap-setup";
import type { PublishedExhibition } from "@/server/catalog/published-showroom";
import { openShowroomOverview, sampleShowroom, showroomGeometry, showroomLayer, showroomLayouts, showroomScore } from "./showroom-score";
import styles from "./showroom.module.css";

const immersive = "(min-width: 64em) and (min-height: 40em) and (prefers-reduced-motion: no-preference)";
const mix = gsap.utils.interpolate;

type PanelFrame = {
  x: number; y: number; width: number; height: number;
  artWidth: number; artHeight: number; storyWidth: number;
  overview: number; story: number; rail: number; art: number;
};

function blendPanel(from: PanelFrame, to: PanelFrame, amount: number): PanelFrame {
  return mix(from, to, amount);
}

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
      artwork: node.querySelector<HTMLElement>("[data-showroom-image]")!,
      overview: node.querySelector<HTMLElement>("[data-showroom-overview]")!,
      story: node.querySelector<HTMLElement>("[data-showroom-story]")!,
      rail: node.querySelector<HTMLButtonElement>("[data-showroom-rail]")!,
    }));
    const count = exhibits.length;
    if (!count) return;
    const media = gsap.matchMedia();
    media.add(immersive, () => {
      const score = showroomScore(count);
      section.style.setProperty("--journey-run", `${score.travel}svh`);
      section.dataset.showroomJourney = "";
      const galleryStyle = getComputedStyle(gallery);
      const labelHeight = parseFloat(galleryStyle.getPropertyValue("--overview-label-height"));
      let gap = parseFloat(galleryStyle.columnGap);
      let width = gallery.clientWidth, height = gallery.clientHeight;
      let layouts = showroomLayouts(count, width, height, gap);
      let previous = -1;
      let lastHold: number | undefined;
      const cabinetEase = CustomEase.create("", "M0,0 C.22,.04 .12,1 1,1");
      let painted: PanelFrame[] = [];
      let direct: { from: PanelFrame[]; destination: PanelFrame[]; start: number; end: number; target: number } | undefined;
      let release: { from: PanelFrame[]; start: number; weight: number } | undefined;
      let recoveryTween: gsap.core.Tween | undefined;
      let cancelSelection: (() => void) | undefined;
      let rangeStart: number | undefined;
      let rangeEnd: number | undefined;
      const written: Record<string, string | number>[] = exhibits.map(() => ({}));

      function toggle(node: HTMLElement, enabled: boolean) {
        if (node.inert === !enabled) return;
        if (!enabled && node.contains(document.activeElement)) headingLink?.focus({ preventScroll: true });
        node.inert = !enabled;
      }

      function sequential(progress: number) {
        const { from, to, local, layout } = sampleShowroom(progress, score);
        const settled = from === to;
        const opening = from === -1 && to === 0 && count === 3
          ? openShowroomOverview(layouts[0], layouts[1], width, gap, local)
          : undefined;
        const fade = (start: number, end: number) => showroomGeometry((local - start) / (end - start));
        const panels = exhibits.map((_, index): PanelFrame => {
          const a = layouts[from + 1][index];
          const b = layouts[to + 1][index];
          const overview = settled ? Number(to < 0) : from < 0 ? 1 - fade(.04, .55) : 0;
          const story = settled ? Number(index === to) : index === from ? 1 - fade(.02, .50)
            : index === to ? fade(.43, .97) : 0;
          const rail = settled ? Number(to >= 0 && index !== to) : index === to
            ? (from < 0 ? 0 : 1 - fade(.02, .56))
            : from < 0 || index === from ? fade(.46, .96) : 1;
          const art = settled ? Number(to < 0 || index === to) : index === to
            ? (from < 0 ? 1 : fade(.12, .84))
            : (from < 0 || index === from ? 1 - fade(.16, .87) : 0);
          const rect = opening?.[index] ?? { x: mix(a.x, b.x, layout), y: mix(a.y, b.y, layout),
            width: mix(a.width, b.width, layout), height: mix(a.height, b.height, layout) };
          const desktopActiveWidth = layouts[to + 1][Math.max(0, to)].width * .49;
          const artWidth = from < 0 ? mix(layouts[0][index].width, desktopActiveWidth, settled ? 0 : layout)
            : desktopActiveWidth;
          const labelSpace = from < 0 ? mix(labelHeight, 0, to < 0 ? 0 : layout) : 0;
          const artHeight = Math.max(0, rect.height - labelSpace);
          return { ...rect, artWidth, artHeight, storyWidth: desktopActiveWidth, overview, story, rail, art };
        });
        return { panels, hold: settled ? to : undefined };
      }

      function render(progress: number) {
        if (progress === previous) return;
        previous = progress;
        // Let the artwork keep moving during reading holds without resizing the panel.
        const scale = (1 + progress * .115).toFixed(4);
        for (const { artwork } of exhibits) {
          if (artwork.style.scale !== scale) artwork.style.scale = scale;
        }
        let panels: PanelFrame[];
        let hold: number | undefined;
        if (direct) {
          const { from, destination, start, end, target } = direct;
          const time = gsap.utils.clamp(0, 1, (progress - start) / (end - start));
          panels = destination.map((panel, index) => {
            const initial = from[index];
            const frame = blendPanel(initial, panel, time);
            if (index === target) {
              const space = showroomLayer(frame.width / panel.width, .73, .96);
              frame.story = mix(initial.story, panel.story, space * showroomLayer(time, .22, .84));
              frame.art = mix(initial.art, panel.art, showroomLayer(time, .06, .84));
              frame.rail = initial.rail * (1 - showroomLayer(time, .22, .56));
            } else {
              frame.story = initial.story * (1 - showroomLayer(time, 0, .44));
              frame.art = initial.art * (1 - showroomLayer(time, .18, .8));
              frame.rail = mix(initial.rail, panel.rail, showroomLayer(time, .32, .74));
            }
            return frame;
          });
        } else {
          ({ panels, hold } = sequential(progress));
          if (release) {
            const { from, start, weight } = release;
            const amount = Math.max(weight, showroomLayer(Math.abs(progress - start), 0, .065));
            panels = panels.map((panel, index) => blendPanel(from[index], panel, amount));
            if (amount === 1) release = undefined;
            else hold = undefined;
          }
        }
        section!.dataset.showroomProgress = progress.toFixed(4);
        if (hold !== undefined && lastHold === hold) return;
        lastHold = hold;
        const beat = hold === undefined ? "transition" : hold < 0 ? "overview" : String(hold);
        if (section!.dataset.showroomBeat !== beat) section!.dataset.showroomBeat = beat;
        painted = panels;
        exhibits.forEach(({ node, overview, story, rail }, index) => {
          const panel = panels[index];
          const properties = { x: `${panel.x}px`, y: `${panel.y}px`, width: `${panel.width}px`, height: `${panel.height}px`,
            "art-width": `${panel.artWidth}px`, "art-height": `${panel.artHeight}px`, "story-width": `${panel.storyWidth}px`,
            "overview-alpha": panel.overview, "story-alpha": panel.story, "rail-alpha": panel.rail, "art-alpha": panel.art };
          for (const [key, value] of Object.entries(properties)) {
            if (written[index][key] === value) continue;
            written[index][key] = value;
            node.style.setProperty(`--${key}`, String(value));
          }
          toggle(overview, hold === -1);
          toggle(story, hold === index);
          toggle(rail, panel.rail > .6 && panel.width >= 44);
        });
      }

      const resetGeometry = () => {
        cancelSelection?.();
        recoveryTween?.kill();
        release = undefined;
        previous = -1;
        lastHold = undefined;
      };
      const measure = () => {
        const nextWidth = gallery.clientWidth, nextHeight = gallery.clientHeight;
        const nextGap = parseFloat(getComputedStyle(gallery).columnGap);
        if (width === nextWidth && height === nextHeight && gap === nextGap) return false;
        width = nextWidth;
        height = nextHeight;
        gap = nextGap;
        layouts = showroomLayouts(count, width, height, gap);
        resetGeometry();
        return true;
      };
      const trigger = ScrollTrigger.create({ id: "memora-gallery-journey", trigger: section,
        // The Assembly owns the overlap. The overview's reading hold starts after it releases.
        start: () => {
          const overlap = Math.max(0, -parseFloat(getComputedStyle(section).marginTop));
          return `top+=${overlap} top`;
        },
        end: "bottom bottom", onUpdate: ({ progress }) => render(progress),
        onRefresh: ({ progress, start, end }) => {
          if (!measure() && rangeStart !== undefined && (rangeStart !== start || rangeEnd !== end)) resetGeometry();
          rangeStart = start;
          rangeEnd = end;
          render(progress);
        } });
      render(trigger.progress);
      const resize = new ResizeObserver(() => { if (measure()) render(trigger.progress); });
      resize.observe(gallery);

      const activate = exhibits.map(({ rail }, index) => {
        const jump = () => {
          const preceding = direct?.target ?? sampleShowroom(trigger.progress, score).to;
          cancelSelection?.();
          const start = trigger.progress;
          const end = score.holds[index].destination;
          if (Math.abs(end - start) < .001) return;
          recoveryTween?.kill();
          release = undefined;
          direct = { from: painted, destination: sequential(end).panels, start, end, target: index };
          const destination = trigger.start + (trigger.end - trigger.start) * end;
          cancelSelection = scrollToUserPosition(destination, () => {
            direct = undefined;
            trigger.update();
            previous = -1;
            render(trigger.progress);
            const story = exhibits[index].story;
            if (!story.inert) story.querySelector("a")?.focus({ preventScroll: true });
          }, {
            duration: Math.abs(preceding - index) > 1 ? .84 : .76,
            easing: cabinetEase,
            onCancel: () => {
              direct = undefined;
              const handoff = { from: painted, start: trigger.progress, weight: 0 };
              release = handoff;
              recoveryTween?.kill();
              recoveryTween = gsap.to(handoff, { weight: 1, duration: .32, ease: "power2.out", onUpdate: () => {
                if (release !== handoff) return;
                previous = -1;
                render(trigger.progress);
              } });
            },
          });
        };
        rail.addEventListener("click", jump);
        return () => rail.removeEventListener("click", jump);
      });
      requestScrollRefresh();
      return () => {
        const wasInside = trigger.progress > .005 && trigger.progress < .995;
        const showOnExit = sampleShowroom(trigger.progress, score);
        cancelSelection?.();
        recoveryTween?.kill();
        resize.disconnect();
        activate.forEach((remove) => remove());
        trigger.kill();
        delete section.dataset.showroomJourney;
        delete section.dataset.showroomBeat;
        delete section.dataset.showroomProgress;
        section.style.removeProperty("--journey-run");
        for (const { node, artwork, overview, story, rail } of exhibits) {
          node.removeAttribute("style");
          artwork.style.removeProperty("scale");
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
