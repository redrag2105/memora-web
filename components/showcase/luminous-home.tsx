import { SiteFooter, type SiteFooterContent } from "@/components/ui/site-footer";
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

const homeFooter: SiteFooterContent = {
  title: "Make it yours.",
  description: "Choose a form, make it personal, and keep a memory close.",
  action: { href: "/collection", label: "Choose a ring" },
  links: [
    { href: "#atelier", label: "Creative Atelier" },
    { href: "#memory", label: "Digital Memory" },
    { href: "/account/memory", label: "My Memories" },
    { href: "/order-status", label: "Get help with an order" },
    { href: "/privacy/biometrics", label: "Biometric privacy" },
    { href: "/about", label: "About Memora" },
  ],
};

export function LuminousHome() {
  const consultationEnabled = isAccountConsultationEnabled() || isGuestConsultationEnabled();
  const footer = consultationEnabled
    ? { ...homeFooter, links: [...homeFooter.links, { href: "/consultation", label: "Talk to Memora" }] }
    : homeFooter;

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

      <SiteFooter curveFill="var(--memory-lens-end)" ambientGlow={false} animate={false} luminous content={footer} />
    </main>
  );
}
