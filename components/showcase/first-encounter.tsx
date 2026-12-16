import { ArrowDown, ArrowUpRight } from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { FlagshipHeroImage } from "./flagship-motion";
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
        <div className={styles.content} data-curtain-outgoing-copy>
          <h1 id="luminous-title" className={styles.title}>
            <span className={styles.titleLine}><span data-hero-line>Your story.</span></span>{" "}
            <span className={styles.titleLine}><em data-hero-line>Made tangible.</em></span>
          </h1>
          <p className={styles.description}>Design a ring personalized with your fingerprint or a meaningful sound.</p>
          <StorefrontLink href="/collection" className={styles.action}>Explore the collection <ArrowUpRight size={20} aria-hidden /></StorefrontLink>
        </div>
        <a href="#capabilities" className={styles.jump}>Discover how it works <ArrowDown size={17} aria-hidden /></a>
      </div>
    </section>
  );
}
