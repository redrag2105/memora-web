"use client";

import { useRef, type ReactNode } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap-setup";
import styles from "./anthology.module.css";

export function AnthologyMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const stage = root.current;
    if (!stage) return;
    const chapters = Array.from(stage.querySelectorAll<HTMLElement>("[data-anthology-chapter]"));
    const room = stage.querySelector<HTMLElement>("[data-cabinet-room]");
    const startingChapter = chapters.find((chapter) => `#${chapter.id}` === window.location.hash);
    const anchorFrame = startingChapter && requestAnimationFrame(() => {
      if (window.scrollY < 12) startingChapter.scrollIntoView({ behavior: "instant" });
    });
    const media = gsap.matchMedia();
    media.add({
      motion: "(prefers-reduced-motion: no-preference)",
      wide: "(min-width: 768px) and (min-height: 520px)",
    }, (context) => {
      if (!context.conditions?.motion) return;
      const wide = context.conditions.wide;
      for (const chapter of chapters) {
        const artwork = chapter.querySelectorAll<HTMLElement>("[data-anthology-artwork]");
        if (!artwork.length) continue;
        const nocturne = chapter.id === "nocturne";
        const roseraie = chapter.id === "roseraie";
        const sign = roseraie ? -1 : 1;
        const distance = wide ? nocturne ? 66 : 43 : 16;
        const fabric = chapter.querySelector<HTMLElement>("[data-fabric-artwork]");
        const gallery = chapter.querySelector<HTMLElement>("[data-chapter-gallery]");
        const timeline = gsap.timeline({
          scrollTrigger: {
            id: `anthology-${chapter.id}`,
            trigger: chapter,
            start: "top 91%",
            end: "bottom 14%",
            scrub: .3,
            invalidateOnRefresh: true,
          },
        });
        timeline.addLabel("arrival", 0)
          .addLabel("observation", .28)
          .addLabel("relay", .77)
          .fromTo(artwork, {
            x: (index: number) => nocturne || roseraie ? sign * distance * (index ? .39 : .8) : 0,
            y: (index: number) => nocturne || roseraie ? 0 : distance * (index ? .39 : .72),
            scale: wide ? 1.12 : 1.07,
          }, { x: 0, y: 0, scale: 1, duration: .23, stagger: .024, ease: "power2.out" }, "arrival")
          .to(artwork, { x: (index: number) => -sign * distance * (index ? .2 : .44), y: roseraie ? 8 : -8, scale: 1.08,
            duration: .23, ease: "power1.inOut" }, "relay");

        if (nocturne && gallery) {
          timeline.fromTo(gallery, { "--gallery-light": "-105%" }, {
            "--gallery-light": "120%", duration: .26, ease: "power1.out",
          }, "arrival");
        }
        if (fabric) {
          const drift = nocturne || roseraie ? sign * (wide ? 18 : 6) : 0;
          timeline.fromTo(fabric, { x: -drift, y: wide ? -10 : -4 }, {
            x: drift, y: wide ? 10 : 4, duration: .29, ease: "power1.out",
          }, "arrival");
          if (room && chapter === chapters[0]) timeline.fromTo(room, { "--cabinet-depth": "0px" }, {
            "--cabinet-depth": wide ? "-13px" : "-5px", duration: .26, ease: "power1.out",
          }, "arrival");
        }
      }

      let disposed = false;
      void document.fonts.ready.then(() => { if (!disposed) ScrollTrigger.refresh(); });
      return () => { disposed = true; };
    }, stage);
    return () => {
      if (anchorFrame) cancelAnimationFrame(anchorFrame);
      media.revert();
    };
  }, { scope: root });
  return <div ref={root} className={styles.anthology} data-anthology>{children}</div>;
}
