import { ArrowUpRight } from "lucide-react";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isGuestConsultationEnabled } from "@/server/guest/config";
import { AtelierPreview } from "./atelier-preview";
import { CollectionShowroom } from "./collection-showroom";
import { AssemblySection, AssemblyStoryboard } from "./assembly/assembly-section";
import { FirstEncounter } from "./first-encounter";
import { FlagshipMotion } from "./flagship-motion";
import { DigitalMemory } from "./digital-memory/digital-memory";
import { lensSampleThumbnail, memoryArchiveEntries } from "./memory-archive-data";
import { MemoryLensClosing } from "./memory-lens-closing";
import { SilkFold } from "./silk-fold";
import styles from "./luminous-home.module.css";

export function LuminousHome() {
  const consultationEnabled = isAccountConsultationEnabled() || isGuestConsultationEnabled();

  return (
    <main id="top" className={styles.home}>
      <div className={styles.curtainScene} data-curtain-scene>
        <FirstEncounter />
        <div id="capabilities" role="group" tabIndex={-1} className={styles.traceAnchor} aria-labelledby="engraving-title" />
        <AssemblySection />
        <span className={styles.assemblyEnd} data-assembly-end aria-hidden="true" />
        <svg width="0" height="0" className={styles.curtainDefinition} aria-hidden="true">
          <defs><clipPath id="memora-curtain" clipPathUnits="objectBoundingBox">
            <path data-curtain-path d="M0 0H1000V1000H0Z" transform="scale(.001)" />
          </clipPath></defs>
        </svg>
        <SilkFold />
        <FlagshipMotion />
      </div>
      <AssemblyStoryboard />

      <CollectionShowroom />

      <AtelierPreview />
      <DigitalMemory entries={memoryArchiveEntries} />
      <MemoryLensClosing samplePoster={lensSampleThumbnail} />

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
