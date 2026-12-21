import { ArrowDown, ArrowUpRight, PencilLine } from "lucide-react";
import { ActionMedallion } from "@/components/ui/action-medallion";
import { buttonVariants } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { DesignFromScratchLink } from "@/components/ui/design-from-scratch-link";
import { FlagshipHeroImage } from "./flagship-motion";
import { brandSignatureCopy } from "@/lib/ui/brand-signature-copy";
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
            <span className={`${styles.titleLine} ${styles.signatureLine}`}>
              <em className="font-signature" data-hero-line>{brandSignatureCopy.en.hero}</em>
            </span>
          </h1>
          <p className={styles.description} data-hero-opening-content>Personalize a signature ring from our collections, or bring an entirely new idea to life.</p>
          <div className={styles.actions} data-hero-opening-content>
            <StorefrontLink href="/collection" className={buttonVariants({ variant: "sculptural-porcelain", size: "sculptural", className: styles.action })}>
              <span>Explore the collection</span> <ActionMedallion icon={ArrowUpRight} className="motion-safe:group-hover:[&>svg]:translate-x-0.5 motion-safe:group-hover:[&>svg]:-translate-y-0.5" />
            </StorefrontLink>
            <DesignFromScratchLink className={buttonVariants({ variant: "sculptural-inverse", size: "sculptural", className: styles.action })}>
              <span>Design an original ring</span> <ActionMedallion icon={PencilLine} tone="champagne" />
            </DesignFromScratchLink>
          </div>
        </div>
        <a href="#capabilities" className={styles.jump} data-hero-opening-content>Discover how it works <ArrowDown size={17} aria-hidden /></a>
      </div>
    </section>
  );
}
