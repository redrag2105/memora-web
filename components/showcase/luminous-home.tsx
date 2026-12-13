import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isGuestConsultationEnabled } from "@/server/guest/config";
import { AtelierPreview } from "./atelier-preview";
import { CollectionShowroom } from "./collection-showroom";
import { EngravingPreview } from "./engraving-preview";
import { FirstEncounter } from "./first-encounter";
import { FlagshipMotion } from "./flagship-motion";
import styles from "./luminous-home.module.css";

const journey = [
  { title: "Choose & design", copy: "Explore the collections and make a design in Ring Studio. You can browse, design and use Cart as a guest." },
  { title: "Make it personal", copy: "Keep the ring unengraved or choose Fingerprint or SoundWave. Staff capture fingerprints in store. For SoundWave, signed-in customers submit audio after the initial payment and consent." },
  { title: "Craft & receive", copy: "Personalized designs are reviewed and approved before production. Your order tracks the ring through to pickup or delivery." },
];

export function LuminousHome() {
  const consultationEnabled = isAccountConsultationEnabled() || isGuestConsultationEnabled();

  return (
    <main id="top" className={styles.home}>
      <div className={styles.curtainScene} data-curtain-scene>
        <FirstEncounter />
        <div id="capabilities" role="group" tabIndex={-1} className={styles.traceAnchor} aria-labelledby="engraving-title" />
        <section className={styles.traceChapter} data-curtain-incoming aria-labelledby="engraving-title">
          <div className={styles.traceIntro} data-curtain-copy>
            <h2 id="engraving-title">A trace becomes<br /> a treasure.</h2>
            <p>A fingerprint. A voice. A moment that belongs to no one else. Move the slider to follow the mark into metal.</p>
          </div>
          <EngravingPreview />
        </section>
        <svg width="0" height="0" className={styles.curtainDefinition} aria-hidden="true">
          <defs><clipPath id="memora-curtain" clipPathUnits="objectBoundingBox">
            <path data-curtain-path d="M0 0H1V1H0Z" />
          </clipPath></defs>
        </svg>
        <FlagshipMotion />
      </div>

      <section id="showroom" className={styles.showroom} aria-labelledby="showroom-title">
        <div className={styles.chapterHead}>
          <h2 id="showroom-title">Find your form.</h2>
          <StorefrontLink href="/collection" className={styles.textLink}>View all collections <ArrowUpRight size={17} aria-hidden /></StorefrontLink>
        </div>
        <CollectionShowroom />
      </section>

      <section id="atelier" className={styles.atelier} aria-labelledby="atelier-title">
        <div className={styles.atelierCopy}>
          <h2 id="atelier-title">Designed<br /> around you.</h2>
          <p>Explore form, material and the details that make a ring yours. Ring Studio lets you configure the options available for the design you choose.</p>
          <StorefrontLink href="/collection" className={styles.textLink}>Find a design for Studio <ArrowUpRight size={17} aria-hidden /></StorefrontLink>
        </div>
        <AtelierPreview />
      </section>

      <section id="journey" className={styles.journey} aria-labelledby="journey-title">
        <h2 id="journey-title">From your idea to your ring.</h2>
        <ol>
          {journey.map((step, index) => (
            <li key={step.title}>
              <span className={styles.stepNumber} aria-hidden="true">{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="memory" className={styles.memory} aria-labelledby="memory-title">
        <div className={styles.memoryCopy}>
          <h2 id="memory-title">Beyond<br /> the ring.</h2>
          <p>Eligible personalized rings can carry a private Digital Memory. Keep a photo, a message or a recording and share it with the person it belongs to.</p>
          <details className={styles.lensDetails}>
            <summary>How Memory Lens works</summary>
            <p>For an activated Memory with a supported ring target, the recipient can use the camera in Memory Lens to scan the physical ring. Access follows the Memory’s sharing settings.</p>
          </details>
          <StorefrontLink href="/account/memory" className={styles.textLink}>Open My Memories <ArrowUpRight size={17} aria-hidden /></StorefrontLink>
        </div>
        <figure className={styles.memoryArt}>
          <div className={styles.memoryRing} aria-hidden="true">
            <Image src="/showcase/v2-blank-signet.webp" alt="" fill sizes="(max-width: 760px) 46vw, 340px" />
          </div>
          <div className={styles.memoryPoster}>
            <Image src="/memory-kit/v1/pocket-sunshine/thumbnail.webp" width={480} height={640}
              alt="Pocket Sunshine Digital Memory example showing a photo, a waveform and a personal note in Vietnamese" unoptimized />
          </div>
          <figcaption>Sample Digital Memory</figcaption>
        </figure>
      </section>

      <footer id="contact" className={styles.footer}>
        <div className={styles.footerLayout}>
          <div className={styles.footerClosing}>
            <h2>Make it yours.</h2>
            <StorefrontLink href="/collection" className={styles.primaryLink}>Choose a ring <ArrowUpRight size={18} aria-hidden /></StorefrontLink>
          </div>
          <nav aria-label="Footer" className={styles.footerNav}>
            <StorefrontLink href="/collection">Collections</StorefrontLink>
            <StorefrontLink href="/order-status">My orders</StorefrontLink>
            <StorefrontLink href="/about">About Memora</StorefrontLink>
            <StorefrontLink href="/sizing">Ring sizing</StorefrontLink>
            <StorefrontLink href="/privacy/biometrics">Biometric privacy</StorefrontLink>
            <StorefrontLink href="/account/memory">My Memories</StorefrontLink>
          </nav>
          <div className={styles.support}>
            <h3>Need help?</h3>
            {consultationEnabled && <StorefrontLink href="/consultation" className={styles.textLink}>Talk to Memora <ArrowUpRight size={17} aria-hidden /></StorefrontLink>}
            <p>Open your order for available assistance and next steps.</p>
            <StorefrontLink href="/order-status" className={styles.textLink}>Get help with an order <ArrowUpRight size={17} aria-hidden /></StorefrontLink>
          </div>
        </div>
        <div className={styles.footerBar}>
          <div className={styles.footerIdentity}>
            <MemoraBrandLogo variant="metallic" layout="stacked" size="sm" decorative />
            <p>© 2026 Memora</p>
          </div>
          <a href="#top">Back to top <ArrowUpRight size={15} aria-hidden /></a>
        </div>
      </footer>
    </main>
  );
}
