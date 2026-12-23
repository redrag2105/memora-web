import { SiteFooter } from "@/components/ui/site-footer";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isGuestConsultationEnabled } from "@/server/guest/config";
import { AtelierPreview } from "./atelier-preview";
import { CollectionShowroom } from "./collection-showroom";
import { AssemblySection, AssemblyStoryboard } from "./assembly/assembly-section";
import { FirstEncounter } from "./first-encounter";
import { FlagshipMotion } from "./flagship-motion";
import { HomeOpening } from "./home-opening";
import { DigitalMemory } from "./digital-memory/digital-memory";
import { memoryArchiveEntries } from "./memory-archive-data";
import { MemoryLensClosing } from "./memory-lens-closing";
import { SilkFold } from "./silk-fold";
import styles from "./luminous-home.module.css";

export function LuminousHome() {
  const consultationEnabled = isAccountConsultationEnabled() || isGuestConsultationEnabled();

  return (
    <main id="top" className={styles.home}>
      <HomeOpening />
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
      <MemoryLensClosing />

      <SiteFooter edge="silk" curveFill="var(--memory-lens-end)" consultation={consultationEnabled} animate={false} />
    </main>
  );
}
