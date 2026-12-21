"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Pause, Play, Sparkle } from "lucide-react";
import { lunarCampaign, lunarPresentation, type LunarPresentation, type LunarWindow } from "@/lib/ui/lunar-campaign";
import styles from "./lunar-campaign.module.css";

const Context = createContext<LunarPresentation | null>(null);

export function LunarCampaignProvider({ window: schedule, now, allowPreview, children }: {
  window: LunarWindow | null;
  now: number;
  allowPreview: boolean;
  children: ReactNode;
}) {
  const [clock, setClock] = useState(now);
  useEffect(() => {
    if (!schedule) return;
    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      const current = Date.now();
      setClock(current);
      const boundary = current < schedule.startsAt ? schedule.startsAt : schedule.endsAt;
      if (boundary > current) timer = window.setTimeout(refresh, Math.min(boundary - current, 2_000_000_000));
    };
    timer = window.setTimeout(refresh, 0);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [schedule]);
  return <Context.Provider value={lunarPresentation(schedule, clock, allowPreview)}>{children}</Context.Provider>;
}

export function useLunarCampaign() { return useContext(Context); }

export function LunarMarquee({ mode, obscured, home }: { mode: LunarPresentation; obscured: boolean; home: boolean }) {
  const slot = useRef<HTMLDivElement>(null);
  const group = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const isPreview = mode === "preview";
  const proposal = `Preview · Proposed ${lunarCampaign.proposedRate}% off`;
  const staticCopy = isPreview ? `${lunarCampaign.name} · Proposed ${lunarCampaign.proposedRate}% off (preview)` : lunarCampaign.headline;
  const messages = isPreview
    ? [`${lunarCampaign.name} · ${lunarCampaign.headline}`, proposal, lunarCampaign.celebration, lunarCampaign.supporting]
    : [lunarCampaign.headline, lunarCampaign.celebration, lunarCampaign.name];

  useEffect(() => {
    const first = group.current;
    const ribbon = slot.current;
    const belt = track.current;
    if (!first || !ribbon || !belt) return;
    const resize = new ResizeObserver(() => {
      const width = first.getBoundingClientRect().width;
      if (!width) return;
      belt.style.setProperty("--lunar-travel", `${-width}px`);
      belt.style.setProperty("--lunar-duration", `${width / 30}s`);
      belt.setAttribute("data-measured", "");
    });
    const intersection = new IntersectionObserver(([entry]) => {
      ribbon.toggleAttribute("data-offscreen", !entry.isIntersecting);
    }, { rootMargin: "-64px 0px 0px 0px" });
    resize.observe(first);
    const bar = belt.closest("[data-lunar-marquee]");
    if (bar) intersection.observe(bar);
    return () => { resize.disconnect(); intersection.disconnect(); };
  }, []);

  return <div className={styles.slot} ref={slot} data-lunar-slot="" data-home-marquee={home || undefined} data-obscured={obscured || undefined}>
    <aside aria-label={lunarCampaign.name} className={styles.bar} data-lunar-marquee="" data-paused={paused || undefined}>
      <div className={styles.viewport}>
        <span className="sr-only">{staticCopy}</span>
        <div className={styles.staticCopy} aria-hidden="true"><Sparkle size={12} />{staticCopy}</div>
        <div className={styles.track} ref={track} aria-hidden="true">
          {[0, 1].map((copy) => <div key={copy} className={styles.group} ref={copy === 0 ? group : undefined}>
            {[...messages, ...messages].map((message, index) => <span key={index}><Sparkle size={12} />{message}</span>)}
          </div>)}
        </div>
      </div>
      <button type="button" className={styles.pause} aria-label={paused ? "Resume seasonal announcement" : "Pause seasonal announcement"}
        onClick={() => setPaused(!paused)}>{paused ? <Play size={13} aria-hidden /> : <Pause size={13} aria-hidden />}</button>
    </aside>
  </div>;
}

export function LunarOfferNote({ placement }: { placement: "collection" | "studio" }) {
  const mode = useLunarCampaign();
  if (!mode) return null;
  const preview = mode === "preview";
  const headline = preview ? "Lunar New Year Gift" : lunarCampaign.name;
  const line = preview ? placement === "studio"
    ? `Preview · Proposed ${lunarCampaign.proposedRate}% off eligible custom orders`
    : `Preview · Proposed ${lunarCampaign.proposedRate}% off`
    : placement === "studio" ? "A new year for your next design" : lunarCampaign.headline;
  return <div className={styles.note} data-lunar-note={placement}>
    <span><Sparkle size={13} aria-hidden />{headline}</span>
    <span>{line}</span>
  </div>;
}
