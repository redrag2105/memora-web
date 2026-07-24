"use client";

import { useRef } from "react";
import { PROMO_FOOTER } from "@/components/landing/promo-content";
import { landingScrollTrigger } from "@/components/landing/landing-scroll-config";
import {
  gsap,
  prefersReducedMotion,
  ScrollTrigger,
  useGSAP,
} from "@/lib/gsap-setup";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

export function SiteFooter({
  className = "",
  /** Fill color for the “Back to top” curve — should match the section above. */
  curveFill = "#eee7dc",
}: {
  className?: string;
  curveFill?: string;
}) {
  const footerRef = useRef<HTMLElement>(null);
  const hasSurfaceOverride = className.includes("bg-");

  useGSAP(
    () => {
      const footer = footerRef.current;
      if (!footer || prefersReducedMotion()) return;

      const curve = footer.querySelector<SVGElement>(".footer-curve");
      const backTop = footer.querySelector<HTMLElement>(".footer-back-top");
      const content = footer.querySelector<HTMLElement>(".footer-content");
      const rule = footer.querySelector<HTMLElement>(".footer-rule");

      gsap.set([backTop, content, rule], { autoAlpha: 0, y: 22 });
      // Scale from the top edge only — never translate up (that opens a black seam).
      gsap.set(curve, {
        scaleY: 0.96,
        transformOrigin: "50% 0%",
      });

      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: landingScrollTrigger({
          trigger: footer,
          start: "top 92%",
          end: "top 46%",
          scrub: 0.95,
          refreshPriority: -8,
        }),
      });

      timeline
        .to(curve, { scaleY: 1, duration: 0.58 }, 0)
        .to(backTop, { autoAlpha: 1, y: 0, duration: 0.28 }, 0.12)
        .to(content, { autoAlpha: 1, y: 0, duration: 0.5 }, 0.22)
        .to(rule, { autoAlpha: 1, y: 0, duration: 0.36 }, 0.38);

      requestAnimationFrame(() => ScrollTrigger.refresh());
    },
    { scope: footerRef },
  );

  return (
    <footer
      ref={footerRef}
      id="contact"
      className={cn(
        "relative -mt-px min-h-[29rem] overflow-hidden border-t-0 px-6 pt-[clamp(10.5rem,18vw,14.5rem)] pb-12 text-center text-txt-inverse md:px-16 md:pb-14",
        className,
      )}
    >
      {/* Seals the seam so subpixel gaps never show the dark footer fill. */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-[15] h-3"
        style={{ backgroundColor: curveFill }}
        aria-hidden="true"
      />
      {!hasSurfaceOverride && (
        <div
          className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(180deg,#071114_0%,#050707_100%)]"
          aria-hidden="true"
        />
      )}
      <svg
        className="footer-curve pointer-events-none absolute inset-x-0 top-0 z-20 h-[clamp(10.5rem,18vw,15rem)] w-full will-change-transform"
        viewBox="0 0 1440 300"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M0 0H1440V92H1134C928 92 790 148 720 236C650 148 512 92 306 92H0V0Z"
          fill={curveFill}
        />
      </svg>
      <div
        className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_70%_42%_at_50%_18%,rgba(201,173,122,0.12),transparent_64%),radial-gradient(ellipse_76%_48%_at_50%_110%,rgba(26,51,64,0.28),transparent_70%)]"
        aria-hidden="true"
      />
      <a
        href="#top"
        className={cn(
          tw.label,
          "footer-back-top absolute top-[clamp(4.15rem,7.6vw,5.9rem)] left-1/2 z-30 -translate-x-1/2 text-ring-primary/58 opacity-0 transition-colors duration-300 hover:text-ring-primary",
        )}
      >
        Back to top
        <span
          className="mx-auto mt-2 block h-px w-12 bg-ring-primary/22"
          aria-hidden="true"
        />
      </a>

      <div className="footer-content relative z-30 mx-auto flex min-h-[13.5rem] w-full max-w-6xl flex-col justify-center gap-9 opacity-0 will-change-[transform,opacity]">
        <div className="grid items-center gap-12 text-center md:grid-cols-2">
          <div className="mx-auto max-w-xs md:mx-0 md:text-left">
            <p className={tw.footerMark}>BioRing</p>
            <p className="mt-5 font-sans text-xs leading-[1.85] font-light tracking-[0.08em] text-txt-inverse/48 uppercase">
              Private memory jewelry crafted for one recipient, one secret, and
              one ring.
            </p>
          </div>

          <div className="flex flex-col items-center gap-5 md:items-end">
            <p className={cn(tw.label, "text-ring-accent/42")}>Explore</p>
            <nav
              className="grid w-full max-w-sm grid-cols-2 gap-x-12 gap-y-4 text-center md:text-right"
              aria-label="Footer"
            >
              {PROMO_FOOTER.links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className={cn(
                    tw.label,
                    "text-txt-inverse/38 transition-colors duration-300 hover:text-ring-accent/88",
                  )}
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </div>
        </div>

        <div className="footer-rule h-px w-full bg-linear-to-r from-transparent via-ring-accent/18 to-transparent opacity-0 will-change-[transform,opacity]" />

        <div className="flex flex-col items-center gap-5 text-center md:flex-row md:justify-between">
          <p className={cn(tw.label, "text-txt-inverse/32")}>
            Copyright 2026 BioRing
          </p>
          <p className={cn(tw.label, "text-ring-accent/34")}>
            Secret QR / Biometric Engraving / Atelier Finish
          </p>
        </div>
      </div>
    </footer>
  );
}
