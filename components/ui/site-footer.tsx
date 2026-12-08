"use client";

import { useId, useRef } from "react";
import { PROMO_FOOTER } from "@/components/landing/promo-content";
import { landingScrollTrigger } from "@/components/landing/landing-scroll-config";
import {
  gsap,
  prefersReducedMotion,
  ScrollTrigger,
  useGSAP,
} from "@/lib/gsap-setup";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

/** Light tongue that dips for “Back to top” — also used as a knockout hole. */
const CURVE_PATH =
  "M0 0H1440V92H1134C928 92 790 148 720 236C650 148 512 92 306 92H0V0Z";

const CURVE_HEIGHT = "h-[clamp(10.5rem,18vw,15rem)]";
const FOOTER_DARK_TOP = "#071114";

export function SiteFooter({
  className = "",
  /** Fill color for the “Back to top” curve — should match the section above. */
  curveFill = "#eee7dc",
  /**
   * Knock out the tongue so the page shell (tone + silk) shows through —
   * no separate painted fill, so there is no seam with the last section.
   */
  curveSilk = false,
  /** Soft gold/blue radial wash over the dark footer body. */
  ambientGlow = true,
}: {
  className?: string;
  curveFill?: string;
  curveSilk?: boolean;
  ambientGlow?: boolean;
}) {
  const footerRef = useRef<HTMLElement>(null);
  const maskId = `footer-curve-mask-${useId().replace(/:/g, "")}`;
  const hasSurfaceOverride = className.includes("bg-");
  const knockout = curveSilk && !hasSurfaceOverride;

  useGSAP(
    () => {
      const footer = footerRef.current;
      if (!footer || prefersReducedMotion()) return;

      const curve = footer.querySelector<SVGElement>(".footer-curve");
      const backTop = footer.querySelector<HTMLElement>(".footer-back-top");
      const content = footer.querySelector<HTMLElement>(".footer-content");
      const rule = footer.querySelector<HTMLElement>(".footer-rule");

      gsap.set([backTop, content, rule], { autoAlpha: 0, y: 22 });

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

      // Knockout curve is a hole into the page shell — do not scaleY (opens a silk seam).
      if (!knockout && curve) {
        gsap.set(curve, {
          scaleY: 0.96,
          transformOrigin: "50% 0%",
        });
        timeline.to(curve, { scaleY: 1, duration: 0.58 }, 0);
      }

      timeline
        .to(backTop, { autoAlpha: 1, y: 0, duration: 0.28 }, 0.12)
        .to(content, { autoAlpha: 1, y: 0, duration: 0.5 }, 0.22)
        .to(rule, { autoAlpha: 1, y: 0, duration: 0.36 }, 0.38);

      requestAnimationFrame(() => ScrollTrigger.refresh());
    },
    { scope: footerRef, dependencies: [knockout] },
  );

  return (
    <footer
      ref={footerRef}
      id="contact"
      className={cn(
        "relative z-10 -mt-px min-h-[29rem] overflow-hidden border-t-0 px-6 pt-[clamp(10.5rem,18vw,14.5rem)] pb-12 text-center text-txt-inverse md:px-16 md:pb-14",
        className,
      )}
    >
      {knockout ? (
        <>
          {/* Dark body starts under the curve zone — tongue stays clear for page silk. */}
          <div
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 z-0 bg-[linear-gradient(180deg,#071114_0%,#050707_100%)]",
              // Overlap 1px so the lobe SVG and body never flash a hairline.
              "top-[calc(clamp(10.5rem,18vw,15rem)-1px)]",
            )}
            aria-hidden="true"
          />
          {/* Dark lobes only; center path is masked out → last section bg continues. */}
          <svg
            className={cn(
              "footer-curve pointer-events-none absolute inset-x-0 top-0 z-20 w-full will-change-transform",
              CURVE_HEIGHT,
            )}
            viewBox="0 0 1440 300"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <mask
                id={maskId}
                maskUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={1440}
                height={300}
              >
                <rect width={1440} height={300} fill="#fff" />
                <path d={CURVE_PATH} fill="#000" />
              </mask>
            </defs>
            <rect
              width={1440}
              height={300}
              fill={FOOTER_DARK_TOP}
              mask={`url(#${maskId})`}
            />
          </svg>
        </>
      ) : (
        <>
          {/* Seals the seam so subpixel gaps never show the dark footer fill. */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-15 h-3"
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
            className={cn(
              "footer-curve pointer-events-none absolute inset-x-0 top-0 z-20 w-full will-change-transform",
              CURVE_HEIGHT,
            )}
            viewBox="0 0 1440 300"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <path d={CURVE_PATH} fill={curveFill} />
          </svg>
        </>
      )}

      {ambientGlow ? (
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-[radial-gradient(ellipse_70%_42%_at_50%_18%,rgba(201,173,122,0.12),transparent_64%),radial-gradient(ellipse_76%_48%_at_50%_110%,rgba(26,51,64,0.28),transparent_70%)]",
            knockout
              ? "top-[calc(clamp(10.5rem,18vw,15rem)-1px)]"
              : "inset-0 top-0",
          )}
          aria-hidden="true"
        />
      ) : null}
      <a
        href="#top"
        className={cn(
          tw.label,
          "footer-back-top absolute top-[clamp(4.15rem,7.6vw,5.9rem)] left-1/2 z-30 -translate-x-1/2 text-ring-primary/58 transition-colors duration-300 hover:text-ring-primary motion-safe:opacity-0",
        )}
      >
        Back to top
        <span
          className="mx-auto mt-2 block h-px w-12 bg-ring-primary/22"
          aria-hidden="true"
        />
      </a>

      <div className="footer-content relative z-30 mx-auto flex min-h-[13.5rem] w-full max-w-6xl flex-col justify-center gap-9 will-change-[transform,opacity] motion-safe:opacity-0">
        <div className="grid items-center gap-12 text-center md:grid-cols-2">
          <div className="mx-auto max-w-xs md:mx-0 md:text-left">
            <p className={tw.footerMark}>Memora</p>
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

        <div className="footer-rule h-px w-full bg-linear-to-r from-transparent via-ring-accent/18 to-transparent will-change-[transform,opacity] motion-safe:opacity-0" />

        <div className="flex flex-col items-center gap-5 text-center md:flex-row md:justify-between">
          <p className={cn(tw.label, "text-txt-inverse/32")}>
            Copyright 2026 Memora
          </p>
          <p className={cn(tw.label, "text-ring-accent/34")}>
            Secret QR / Biometric Engraving / Atelier Finish
          </p>
        </div>
      </div>
    </footer>
  );
}
