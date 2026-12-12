import Image from "next/image";
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { EngravingPreview } from "./engraving-preview";
import styles from "./luminous-home.module.css";

const collections = [
  {
    name: "Aurelia",
    detail: "Warm gold",
    href: "/collection/aurelia",
    image: "/showcase/aurelia-study.webp",
  },
  {
    name: "Nocturne",
    detail: "Cool-toned metal",
    href: "/collection/nocturne",
    image: "/showcase/nocturne-study.webp",
  },
] as const;

export function LuminousHome() {
  return (
    <main id="top" className={styles.home}>
      <section className={styles.hero} aria-labelledby="luminous-title">
        <picture className={styles.heroPlate}>
          <source media="(max-width: 960px)" srcSet="/showcase/luminous-signet-mobile.webp" />
          {/* The art-directed mobile crop and desktop plate each ship as a small WebP. */}
          <img src="/showcase/luminous-signet.webp" width={1536} height={1024}
            alt="" fetchPriority="high" decoding="async" />
        </picture>
        <div className={styles.heroShade} aria-hidden="true" />
        <div className={styles.heroLayout}>
          <div className={styles.heroCopy}>
            <h1 id="luminous-title">Memory <br /><em>into matter.</em></h1>
            <p>Personalized rings that give a fingerprint or a voice a form you can wear.</p>
            <StorefrontLink href="/collection" className={styles.primaryLink}>
              Explore the collection <ArrowUpRight size={19} aria-hidden />
            </StorefrontLink>
          </div>
          <div className={styles.heroFoot}>
            <a href="#capabilities">Discover the engraving <ArrowDown size={17} aria-hidden /></a>
            <p>Memora campaign · Signet study</p>
          </div>
        </div>
      </section>

      <section id="capabilities" className={styles.engraving} aria-labelledby="engraving-title">
        <div className={styles.sectionRail}>
          <h2 id="engraving-title">A mark only<br className={styles.desktopBreak} /> you can make.</h2>
          <p>Choose a sample, then drag the slider to see the original trace take shape in metal.</p>
          <StorefrontLink href="/about" className={styles.textLink}>
            Meet the atelier <ArrowRight size={17} aria-hidden />
          </StorefrontLink>
        </div>
        <EngravingPreview />
      </section>

      <section id="journey" className={styles.showroom} aria-labelledby="showroom-title">
        <div className={styles.sectionHeader}>
          <h2 id="showroom-title">Find your form.</h2>
          <StorefrontLink href="/collection" className={styles.textLink}>
            View all collections <ArrowRight size={17} aria-hidden />
          </StorefrontLink>
        </div>
        <div className={styles.collectionGrid}>
          {collections.map((collection) => (
            <StorefrontLink key={collection.href} href={collection.href} className={styles.collectionLink}>
              <div className={styles.collectionImage}>
                <Image src={collection.image} alt="" fill sizes="(max-width: 640px) 100vw, 53vw" />
              </div>
              <div className={styles.collectionCaption}>
                <div>
                  <h3>{collection.name}</h3>
                  <p>{collection.detail}</p>
                </div>
                <ArrowUpRight size={23} aria-hidden />
              </div>
            </StorefrontLink>
          ))}
        </div>
      </section>

      <section id="memory" className={styles.memory} aria-labelledby="memory-title">
        <div className={styles.memoryVisual} aria-hidden="true">
          <Image src="/showcase/memory-handover.webp" alt="" fill sizes="(max-width: 760px) 100vw, 54vw" />
        </div>
        <div className={styles.memoryCopy}>
          <h2 id="memory-title">More than<br /><em>meets the eye.</em></h2>
          <p>Eligible personalized rings can carry a private Digital Memory. Choose what to keep, then share it with the person it belongs to.</p>
          <StorefrontLink href="/account/memory" className={styles.textLink}>
            Open My Memories <ArrowUpRight size={17} aria-hidden />
          </StorefrontLink>
        </div>
      </section>

      <footer id="contact" className={styles.footer}>
        <div className={styles.footerContent}>
          <div id="atelier">
            <h2>Make it yours.</h2>
            <p>Choose a ring to begin designing in the Studio.</p>
            <StorefrontLink href="/collection" className={styles.primaryLink}>
              Choose a ring <ArrowUpRight size={19} aria-hidden />
            </StorefrontLink>
          </div>
          <nav className={styles.footerNav} aria-label="Footer">
            <StorefrontLink href="/order-status">View my orders</StorefrontLink>
            <StorefrontLink href="/about">About Memora</StorefrontLink>
            <StorefrontLink href="/sizing">Ring sizing</StorefrontLink>
            <StorefrontLink href="/privacy/biometrics">Biometric privacy</StorefrontLink>
          </nav>
        </div>
        <div className={styles.footerBar}>
          <p>© 2026 Memora</p>
          <a href="#top">Back to top <ArrowUpRight size={15} aria-hidden /></a>
        </div>
      </footer>
    </main>
  );
}
