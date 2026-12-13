import { ArrowDown, ArrowUpRight } from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { FlagshipHeroImage, FlagshipMotion } from "./flagship-motion";
import styles from "./first-encounter.module.css";

export function FirstEncounter() {
  return (
    <section className={styles.hero} data-flagship-hero aria-labelledby="luminous-title">
      <div className={styles.stage} data-hero-stage aria-hidden="true">
        <div className={styles.campaign} data-hero-object>
          <div className={styles.entrance} data-hero-entrance><FlagshipHeroImage /></div>
        </div>
      </div>
      <div className={styles.frame}>
        <div className={styles.content}>
          <p className={styles.eyebrow}>Personal by design</p>
          <h1 id="luminous-title" className={styles.title}>Your story. <em data-hero-accent>Made tangible.</em></h1>
          <p className={styles.description}>A touch, a voice, a memory. Made into a ring you can wear.</p>
          <StorefrontLink href="/collection" className={styles.action}>Explore the collection <ArrowUpRight size={20} aria-hidden /></StorefrontLink>
        </div>
        <a href="#capabilities" className={styles.jump}>Discover the engraving <ArrowDown size={17} aria-hidden /></a>
      </div>
      <FlagshipMotion />
    </section>
  );
}
