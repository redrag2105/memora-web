"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";

import { ArrowUpRight } from "lucide-react";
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
import { storefrontFooterDestination } from "@/lib/ui/storefront-navigation";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";

/** Light tongue that dips for “Back to top” — also used as a knockout hole. */
const CURVE_PATH =
  "M0 0H1440V92H1134C928 92 790 140 720 212C650 140 512 92 306 92H0V0Z";

const CURVE_HEIGHT = "h-[clamp(10.5rem,18vw,15rem)]";
const FOOTER_DARK_TOP = "#071114";
const footerLink = "rounded-sm font-sans text-sm decoration-current underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current motion-safe:transition-colors motion-safe:duration-180";

type FooterLink = { label: string; href: string };

export type SiteFooterContent = {
  title: string;
  description: string;
  action: FooterLink;
  links: readonly FooterLink[];
};

export function SiteFooter({
  className = "",
  /** Fill color for the “Back to top” curve — should match the section above. */
  curveFill = "#eee7dc",
  /**
   * Knock out the tongue so the page shell (tone + silk) shows through —
   * no separate painted fill, so there is no seam with the last section.
   */
  curveSilk = false,
  darkCurve = false,
  /** Soft gold/blue radial wash over the dark footer body. */
  ambientGlow = true,
  landing = false,
  animate = true,
  luminous = false,
  content,
}: {
  className?: string;
  curveFill?: string;
  curveSilk?: boolean;
  darkCurve?: boolean;
  ambientGlow?: boolean;
  landing?: boolean;
  animate?: boolean;
  luminous?: boolean;
  content?: SiteFooterContent;
}) {
  const footerRef = useRef<HTMLElement>(null);
  const maskId = `footer-curve-mask-${useId().replace(/:/g, "")}`;
  const hasSurfaceOverride = className.includes("bg-");
  const knockout = curveSilk && !hasSurfaceOverride;
  const footerLinks = content?.links ?? PROMO_FOOTER.links.map((link) => ({
    ...link, href: storefrontFooterDestination(link.href, landing),
  }));
  const links = footerLinks.some(({ href }) => href === "/design") ? footerLinks : [...footerLinks, { href: "/design", label: "Design Studio" }];

  useGSAP(
    () => {
      const footer = footerRef.current;
      if (!footer || !animate || prefersReducedMotion()) return;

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

      const frame = requestAnimationFrame(() => ScrollTrigger.refresh());
      return () => cancelAnimationFrame(frame);
    },
    { scope: footerRef, dependencies: [animate, knockout], revertOnUpdate: true },
  );

  return (
    <footer
      ref={footerRef}
      data-storefront-footer="full"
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
              className={cn("pointer-events-none absolute inset-0 z-0",
                luminous ? "bg-(image:--luminous-footer)" : "bg-[linear-gradient(180deg,#071114_0%,#050707_100%)]")}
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
        href="#storefront-content"
        className={cn(
          luminous ? "text-xs font-semibold tracking-wide" : tw.label,
          "footer-back-top absolute top-[clamp(3.9rem,7.2vw,5.5rem)] left-1/2 z-30 -translate-x-1/2 transition-colors duration-300",
          darkCurve ? "text-txt-inverse/75 hover:text-txt-inverse"
            : luminous ? "text-(color:--luminous-ocean) hover:underline" : "text-ring-primary/58 hover:text-ring-primary",
          animate && "motion-safe:opacity-0",
        )}
      >
        Back to top
        <span
          className={cn("mx-auto mt-2 block h-px w-12", darkCurve ? "bg-txt-inverse/45" : "bg-ring-primary/22")}
          aria-hidden="true"
        />
      </a>

      <div className={cn("footer-content relative z-30 mx-auto flex min-h-[13.5rem] w-full max-w-6xl flex-col justify-center gap-9",
        animate && "will-change-[transform,opacity] motion-safe:opacity-0")}>
        <div className="grid items-center gap-12 text-center md:grid-cols-2">
          <div className="mx-auto max-w-xs md:mx-0 md:text-left">
            {luminous ? <MemoraBrandLogo /> : <p className={tw.footerMark}>Memora</p>}
            {content && <p className="mt-5 font-sans text-2xl font-semibold tracking-tight text-txt-inverse">{content.title}</p>}
            <p className={cn("mt-5 font-sans text-xs leading-[1.85]",
              content && "mt-2",
              luminous ? "font-medium text-(color:--luminous-glacier)" : "font-light tracking-[0.08em] text-txt-inverse/48 uppercase")}>
              {content?.description ?? "Private memory jewelry crafted for one recipient, one secret, and one ring."}
            </p>
            {content && (
              <Link href={content.action.href} className={cn(footerLink,
                "mt-4 inline-flex min-h-11 items-center gap-3 px-4 font-semibold text-(color:--luminous-ocean) bg-(color:--luminous-porcelain) hover:bg-(color:--luminous-glacier) focus-visible:outline-(color:--luminous-porcelain)")}>
                {content.action.label} <ArrowUpRight size={16} aria-hidden />
              </Link>
            )}
          </div>

          <div className="flex flex-col items-center gap-5 md:items-end">
            {!luminous && <p className={cn(tw.label, "text-ring-accent/42")}>Explore</p>}
            <nav
              className="grid w-full max-w-sm grid-cols-2 gap-x-12 gap-y-4 text-center md:text-right"
              aria-label="Footer"
            >
              {links.map((link) => (
                <Link key={link.href} href={link.href} className={cn(footerLink, "text-txt-inverse/70 hover:text-ring-accent")}>
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        <div className={cn("footer-rule h-px w-full bg-linear-to-r from-transparent via-ring-accent/18 to-transparent",
          animate && "will-change-[transform,opacity] motion-safe:opacity-0")} />

        <div className="flex flex-col items-center gap-5 text-center md:flex-row md:justify-between">
          <p className="font-sans text-sm text-txt-inverse/60">© 2026 Memora</p>
          {!luminous && <p className={cn(tw.label, "text-ring-accent/34")}>
            Secret QR / Biometric Engraving / Atelier Finish
          </p>}
        </div>
      </div>
    </footer>
  );
}
