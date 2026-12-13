import { ArrowDown, ArrowUpRight } from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { fingerprintRidges } from "./engraving-art";
import { FlagshipHeroImage, FlagshipMotion } from "./flagship-motion";
import styles from "./first-encounter.module.css";

const macroGrooves = [
  "M852 693C922 558 1053 414 1192 391",
  "M887 707C951 580 1052 474 1195 444",
  "M917 720C976 599 1073 506 1194 490",
  "M954 726C1007 618 1094 545 1188 537",
  "M991 721C1036 643 1097 583 1163 574",
] as const;

export function FirstEncounter() {
  return (
    <section className={styles.hero} data-flagship-hero aria-labelledby="luminous-title">
      <div className={styles.stage} data-hero-stage aria-hidden="true">
        <div className={styles.atmosphere} data-hero-atmosphere />
        <div className={styles.campaign} data-hero-object>
          <div className={styles.entrance} data-hero-entrance><FlagshipHeroImage /></div>
        </div>
        <div className={styles.foreground} data-hero-foreground />
        <div className={styles.macro} data-hero-macro>
          <div className={styles.macroPhoto} data-macro-photo />
          <svg viewBox="0 0 1536 1024" preserveAspectRatio="xMidYMid slice" className={styles.matchTrace}>
            <g data-macro-grooves>{macroGrooves.map((d) => <path key={d} d={d} pathLength="1" />)}</g>
            <g data-match-mark transform="translate(825 304) scale(1.53)">
              {fingerprintRidges.map((d) => <path key={d} d={d} />)}
            </g>
          </svg>
        </div>
      </div>
      <div className={styles.frame}>
        <div className={styles.content}>
          <p className={styles.eyebrow}>Personal by design</p>
          <h1 id="luminous-title" className={styles.title}>Your story. <em data-hero-accent>Made tangible.</em></h1>
          <p className={styles.description}>Turn a memory into something you can wear. Create a ring personalized with a fingerprint or a voice.</p>
          <StorefrontLink href="/collection" className={styles.action}>Explore the collection <ArrowUpRight size={20} aria-hidden /></StorefrontLink>
        </div>
        <a href="#capabilities" className={styles.jump}>Discover the engraving <ArrowDown size={17} aria-hidden /></a>
      </div>
      <FlagshipMotion />
    </section>
  );
}
