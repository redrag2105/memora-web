"use client";

import { useEffect, useRef, useState } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowUpRight } from "lucide-react";
import {
  gsap,
  prefersReducedMotion,
  ScrollTrigger,
  useGSAP,
} from "@/lib/gsap-setup";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import {
  landingScrollTrigger,
  LANDING_SCRUB,
} from "@/components/landing/landing-scroll-config";
import { useLenis } from "@/components/landing/lenis-context";
import { DesignCodeLookup } from "@/components/landing/design-code-lookup";
import { buttonVariants } from "@/components/ui/button";
import { MEMORA_DURATION, MEMORA_EASE_OUT } from "@/components/landing/memora-motion";

const heroVideo = "/video/banner2.mp4";
const heroPoster = "/video/banner2-poster.webp";

export function AvantHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const ambientRef = useRef<HTMLDivElement>(null);
  const videoFrameRef = useRef<HTMLDivElement>(null);
  const videoArtRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoReady, setVideoReady] = useState(false);
  const lenis = useLenis();

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const reveal = () => { if (!video.error) setVideoReady(true); };
    const resume = () => {
      if (document.visibilityState === "visible" && video.paused && !video.error) {
        void video.play().catch(() => { /* The poster remains visible if autoplay is blocked. */ });
      }
    };

    const supportsVideoFrames = typeof video.requestVideoFrameCallback === "function";
    const frame = supportsVideoFrames ? video.requestVideoFrameCallback(reveal) : window.requestAnimationFrame(() => {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) reveal();
    });
    if (!supportsVideoFrames) video.addEventListener("loadeddata", reveal, { once: true });
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);

    return () => {
      if (supportsVideoFrames) video.cancelVideoFrameCallback(frame);
      else {
        window.cancelAnimationFrame(frame);
        video.removeEventListener("loadeddata", reveal);
      }
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", resume);
    };
  }, []);

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;
      const copy = Array.from(section.querySelectorAll("[data-hero-reveal]"));
      const actions = section.querySelectorAll("[data-hero-cta]");
      if (prefersReducedMotion()) {
        gsap.set(copy, { y: 0, autoAlpha: 1 });
        return;
      }

      const copyStart = 0.2;
      const copyStagger = 0.095;
      const taglinePosition = copy.findIndex((item) => item.hasAttribute("data-hero-tagline"));
      const tl = gsap.timeline({
        defaults: { ease: MEMORA_EASE_OUT },
        delay: 1.15,
      });

      gsap.set(copy, { y: 34, autoAlpha: 0 });
      gsap.set(actions, { clipPath: "inset(0% 50% 0% 50%)", visibility: "hidden" });

      gsap.fromTo(
        videoArtRef.current,
        { scale: 1.14, filter: "blur(10px)" },
        { scale: 1, filter: "blur(0px)", duration: 2.2, ease: "power3.out" },
      );

      tl.fromTo(
        "[data-hero-frame]",
        { clipPath: "inset(18% 14% 18% 14%)", autoAlpha: 0, scale: 0.96 },
        {
          clipPath: "inset(0% 0% 0% 0%)",
          autoAlpha: 1,
          scale: 1,
          duration: 1.2,
          ease: "power3.inOut",
        },
        0,
      )
        .to(
          copy,
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.9,
            stagger: copyStagger,
          },
          copyStart,
        )
        .addLabel("hero-actions", copyStart + Math.max(0, taglinePosition) * copyStagger)
        .set(actions, { visibility: "visible" }, "hero-actions")
        .to(actions, { clipPath: "inset(0% 0% 0% 0%)", duration: MEMORA_DURATION.fast, clearProps: "clipPath,visibility" }, "hero-actions")
        .fromTo(
          "[data-hero-rule]",
          { scaleX: 0, transformOrigin: "left center" },
          { scaleX: 1, duration: 1.1, ease: "power3.inOut" },
          0.36,
        );
    },
    { scope: sectionRef },
  );

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (
        !section ||
        !sceneRef.current ||
        !dimRef.current ||
        !contentRef.current ||
        !lenis
      ) {
        return;
      }

      if (prefersReducedMotion()) {
        gsap.set([sceneRef.current, dimRef.current, contentRef.current], {
          clearProps: "transform,opacity,visibility",
        });
        return;
      }

      gsap.set(dimRef.current, { autoAlpha: 0 });

      const transition = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: landingScrollTrigger({
          id: "hero-to-capabilities",
          trigger: section,
          start: "top top",
          end: "bottom top",
          scrub: LANDING_SCRUB.luxury,
          refreshPriority: -20,
        }),
      });

      transition
        .to(sceneRef.current, { yPercent: 16, scale: 1.035, force3D: true }, 0)
        .to(dimRef.current, { autoAlpha: 0.74 }, 0)
        .to(
          contentRef.current,
          { yPercent: -16, autoAlpha: 0.32, force3D: true },
          0,
        );

      return () => {
        ScrollTrigger.getById("hero-to-capabilities")?.kill();
      };
    },
    { scope: sectionRef, dependencies: [lenis], revertOnUpdate: true },
  );

  return (
    <section
      ref={sectionRef}
      className="relative h-[100svh] min-h-[720px] w-full overflow-hidden bg-black text-txt-inverse max-md:min-h-[760px]"
    >
      <div
        ref={sceneRef}
        className="hero-scene absolute inset-0 bg-ring-secondary bg-[radial-gradient(circle_at_72%_42%,color-mix(in_srgb,var(--color-ring-accent)_18%,transparent),transparent_24%),radial-gradient(ellipse_86%_72%_at_48%_100%,color-mix(in_srgb,var(--color-ring-primary)_70%,transparent),transparent_64%)] will-change-transform"
      >
        <div
          ref={ambientRef}
          className="absolute inset-[-4%] will-change-transform"
        >
          <video
            className="absolute inset-0 h-full w-full scale-105 object-cover object-[62%_center] opacity-28 mix-blend-luminosity md:object-center"
            src={heroVideo}
            poster={heroPoster}
            autoPlay
            loop
            muted
            playsInline
          />
        </div>

        <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/50 via-ring-secondary/30 to-black/78" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_48%,transparent_0%,transparent_28%,rgba(0,0,0,0.62)_76%)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-linear-to-b from-black/75 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[34vh] bg-[linear-gradient(to_bottom,transparent_0%,rgba(10,21,25,0.34)_42%,var(--color-ring-secondary)_100%)]" />
        <div className="pointer-events-none absolute inset-x-0 -bottom-20 z-20 h-44 bg-[radial-gradient(ellipse_72%_100%_at_50%_100%,color-mix(in_srgb,var(--color-ring-accent)_10%,transparent),transparent_72%)] blur-2xl" />
        <div
          ref={dimRef}
          className="pointer-events-none absolute inset-0 z-10 bg-black opacity-0"
          aria-hidden="true"
        />
        <div
          ref={contentRef}
          className="relative z-30 mx-auto grid h-full w-full max-w-7xl grid-cols-1 items-end gap-8 px-6 pt-24 pb-10 will-change-[transform,opacity] md:grid-cols-[0.94fr_1.06fr] md:items-center md:px-10 md:pb-0 xl:px-4"
        >
          <div className="relative z-20 max-w-[41rem] pb-4 text-left md:pb-0">
            <div
              className={cn(tw.headLine, "mb-7 w-44 opacity-70")}
              data-hero-reveal
            />

            <p
              data-hero-reveal
              className={cn(tw.label, "mb-5 text-ring-accent-soft/90")}
            >
              Memora Atelier
            </p>

            <h1 className="font-serif text-[clamp(3.8rem,9.7vw,8.8rem)] leading-[0.84] font-medium text-txt-inverse uppercase">
              <span data-hero-reveal className="block">
                Eternal
              </span>
              <span
                data-hero-reveal
                className="block pl-[clamp(1.4rem,6vw,5.8rem)] text-ring-accent-soft normal-case italic"
              >
                resonance
              </span>
            </h1>

            <div
              data-hero-rule
              className="mt-8 h-px w-[min(32rem,72vw)] bg-linear-to-r from-ring-accent/90 via-ring-accent-soft/55 to-transparent"
            />

            <div className="mt-7 grid max-w-2xl gap-6">
              <p
                data-hero-reveal
                data-hero-tagline
                className="max-w-xl font-serif text-[clamp(1.08rem,1.75vw,1.5rem)] leading-relaxed font-normal text-txt-inverse/74"
              >
                &quot;A private memory, cast in gold and worn close to the
                pulse.&quot;
              </p>

              <div className="flex items-center gap-4 max-sm:flex-wrap">
                <Link
                  data-hero-cta
                  data-page-transition="collection"
                  data-page-transition-color="#fffaf6"
                  href="/collection"
                  className={buttonVariants({ variant: "editorial-ivory", size: "customer-lg", className: "min-w-[220px] focus-visible:outline-ring-accent-soft" })}
                >
                  <span>Browse rings</span>
                  <ArrowUpRight
                    className="size-4"
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                </Link>
                <DesignCodeLookup />
                <div
                  data-hero-reveal
                  className="h-px w-16 bg-ring-accent/55 max-sm:hidden"
                />
              </div>

              <div
                data-hero-reveal
                className="flex gap-3 text-[10px] font-medium tracking-[0.16em] text-txt-inverse/62 uppercase max-sm:flex-wrap"
              >
                <span className="border-l border-ring-accent/50 pl-3">
                  Memory alloy
                </span>
                <span className="border-l border-ring-accent/50 pl-3">
                  Biometric craft
                </span>
              </div>
            </div>
          </div>

          <div
            ref={videoFrameRef}
            data-hero-frame
            className="relative z-10 ml-auto h-[min(62vh,40rem)] min-h-[24rem] w-full max-w-[39rem] will-change-transform motion-safe:opacity-0 max-md:h-[35vh] max-md:min-h-[17rem] max-md:max-w-none"
          >
            <div className="absolute right-[1%] -bottom-7 left-[4%] h-24 rounded-[50%] bg-black/50 blur-2xl" />

            <div className="relative h-full overflow-hidden rounded-md border border-ring-accent-soft/24 bg-ring-secondary/36 shadow-[inset_0_1px_0_rgba(250,248,245,0.22),inset_0_-70px_100px_rgba(0,0,0,0.3),0_34px_118px_rgba(0,0,0,0.48)] backdrop-blur-lg">
              <div ref={videoArtRef} className="absolute inset-0 scale-[1.08] bg-cover bg-center opacity-[0.56] saturate-[0.68]"
                style={{ backgroundImage: `url(${heroPoster})` }} aria-hidden="true">
                <video
                  ref={videoRef}
                  className={cn("absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-300 motion-reduce:transition-none",
                    videoReady ? "opacity-100" : "opacity-0")}
                  src={heroVideo}
                  onError={() => setVideoReady(false)}
                  autoPlay
                  loop
                  muted
                  playsInline
                />
              </div>
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(118deg,rgba(250,248,245,0.18)_0%,rgba(250,248,245,0.035)_28%,rgba(10,21,25,0.08)_50%,rgba(250,248,245,0.1)_72%,rgba(0,0,0,0.52)_100%)]" />
              <div className="pointer-events-none absolute top-[10%] left-[9%] h-[72%] w-[34%] bg-linear-to-r from-txt-inverse/12 to-transparent blur-md" />
              <div className="pointer-events-none absolute inset-x-7 top-7 flex items-center justify-between border-t border-ring-accent-soft/36 pt-4 text-[10px] font-medium tracking-[0.2em] text-ring-accent-soft/72 uppercase">
                {/* <span>01</span>
                <span>Pulse archive</span> */}
              </div>
              <div className="pointer-events-none absolute top-[18%] right-8 h-32 w-1 bg-txt-inverse/20 blur-[2px]" />
              <div className="pointer-events-none absolute right-0 bottom-0 left-0 h-[38%] bg-linear-to-t from-black/60 to-transparent" />
              <div className="pointer-events-none absolute right-5 bottom-6 left-5 h-px bg-linear-to-r from-ring-accent-soft/75 via-ring-accent/25 to-transparent" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
