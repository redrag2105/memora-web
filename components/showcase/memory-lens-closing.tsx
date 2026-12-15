"use client";

import Image from "next/image";
import { ArrowUpRight, ScanLine } from "lucide-react";
import { useRef } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import styles from "./memory-archive.module.css";

const sampleRing = "/showcase/assembly/fingerprint.webp";
export function MemoryLensClosing({ samplePoster }: { samplePoster: string }) {
  const section = useRef<HTMLElement>(null);
  useGSAP(() => {
    if (!section.current) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ scrollTrigger: { trigger: section.current, start: "top 78%", once: true } })
        .from("[data-lens-ring]", { y: 21, opacity: .8, duration: .69, ease: "power2.out" }, 0)
        .from("[data-lens-phone]", { x: 25, y: 14, rotateY: -15, opacity: 0, duration: .7, ease: "power3.out" }, .19)
        .fromTo("[data-lens-camera]", { opacity: 1 }, { opacity: 0, duration: .33 }, 1.17)
        .fromTo("[data-lens-ray]", { yPercent: -150, opacity: 0 }, { yPercent: 150, opacity: 1, duration: .43, ease: "power2.inOut" }, .67)
        .fromTo("[data-lens-match]", { opacity: 0 }, { opacity: 1, duration: .14 }, 1.06)
        .from("[data-lens-poster]", { opacity: 0, y: 13, scale: .96, duration: .56, ease: "power3.out" }, 1.25);
    });
    return () => media.revert();
  }, { scope: section });

  return (
    <section id="memory-lens" className={styles.lens} ref={section} aria-labelledby="memory-lens-title">
      <div className={styles.lensContent}>
        <h2 id="memory-lens-title">A ring that opens<br /><em>a memory.</em></h2>
        <p>With an eligible Fingerprint or SoundWave ring, a supported engraving can open an activated Digital Memory. You decide who can see it.</p>
        <StorefrontLink href="/account/memory" className={styles.lensLink}>My Memories <ArrowUpRight size={16} aria-hidden /></StorefrontLink>
      </div>
      <figure className={styles.lensFigure}>
        <div className={styles.lensVisual} aria-hidden="true">
          <div className={styles.lensRing} data-lens-ring>
            <Image src={sampleRing} width={960} height={600} sizes="(max-width: 640px) 52vw, 420px" alt="" />
          </div>
          <div className={styles.lensPhone} data-lens-phone>
            <div className={styles.lensScreen}>
              <Image className={styles.lensPoster} data-lens-poster src={samplePoster} width={480} height={640} alt="" unoptimized />
              <div className={styles.lensCamera} data-lens-camera>
                <Image src={sampleRing} width={960} height={600} sizes="180px" alt="" />
                <div className={styles.lensTarget}><ScanLine size={46} strokeWidth={1.16} /><i data-lens-ray /></div>
                <span className={styles.lensMatch} data-lens-match>Sample matched</span>
              </div>
            </div>
          </div>
        </div>
        <figcaption>Memory Lens demonstration · simulated scan</figcaption>
      </figure>
    </section>
  );
}
