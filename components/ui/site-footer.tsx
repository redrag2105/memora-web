"use client";

import { ArrowUp } from "lucide-react";
import { useId, useRef } from "react";
import { usePathname } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { FooterLinkGroup, footerCopyright } from "./footer-navigation";
import { privacyLinks, storefrontCareLinks, storefrontLinks } from "@/lib/ui/storefront-links";
import { useStorefrontSupport } from "./storefront-support";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap-setup";
import { landingScrollTrigger } from "@/components/landing/landing-scroll-config";
import { scrollToPageTop } from "@/components/landing/lenis-scroll-bridge";
import { cn } from "@/lib/utils";
import styles from "./site-footer.module.css";

const curvePath = "M0 0H1440V92H1134C928 92 790 144 720 224C650 144 512 92 306 92H0V0Z";
const discoverLinks = [
  { ...storefrontLinks.collection, label: "Collections" },
  { ...storefrontLinks.studio, label: "Design Studio" },
  storefrontLinks.memory,
  { ...storefrontLinks.about, label: "Our story" },
];

export function SiteFooter({ edge = "standard", curveFill = "var(--luminous-porcelain)", darkCurve = false,
  animate = true, className }: {
  edge?: "standard" | "silk" | "knockout";
  curveFill?: string;
  darkCurve?: boolean;
  animate?: boolean;
  className?: string;
}) {
  const footer = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const support = useStorefrontSupport();
  const mask = useId().replace(/:/g, "");
  const silk = edge !== "standard";

  useGSAP(() => {
    const element = footer.current;
    if (!element || !animate || prefersReducedMotion()) return;
    const groups = element.querySelectorAll<HTMLElement>("[data-footer-group]");
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    gsap.from(groups, {
      y: 10,
      opacity: .92,
      stagger: .045,
      duration: .27,
      ease: "power2.out",
      scrollTrigger: landingScrollTrigger({ trigger: element, start: "top 96%", once: true }),
    });
  }, { scope: footer, dependencies: [animate], revertOnUpdate: true });

  const care = storefrontCareLinks(support, pathname !== "/consultation");
  const backTop = <Link href="#storefront-content" className={styles.backTop} onNavigate={(event) => {
    const top = document.querySelector<HTMLElement>("[data-storefront-skip]") ?? document.getElementById("storefront-content");
    if (!top) return;
    event.preventDefault();
    top.focus({ preventScroll: true });
    scrollToPageTop();
  }}>
    Back to top <ArrowUp size={15} aria-hidden />
  </Link>;
  return <footer ref={footer} id="contact" data-storefront-footer="full" data-footer-edge={edge}
    className={cn(styles.footer, className)}>
    {silk && <div className={styles.transition} data-dark-curve={darkCurve || undefined}>
      <svg viewBox="0 0 1440 300" preserveAspectRatio="none" className={styles.curve} aria-hidden="true" focusable="false">
        {edge === "knockout" ? <>
          <defs><mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="1440" height="300">
            <rect width="1440" height="300" fill="white" />
            <path fill="black" d={curvePath} />
          </mask></defs>
          <rect width="1440" height="300" fill="var(--luminous-ocean)" mask={`url(#${mask})`} />
        </> : <path d={curvePath} fill={curveFill} />}
      </svg>
      {backTop}
    </div>}
    <div className={styles.content}>
      <div className={styles.grid}>
        <div className={styles.brand} data-footer-group="">
          <Link href="/" aria-label="Memora home" className={styles.brandLink}><MemoraBrandLogo className={styles.brandLogo} decorative /></Link>
          <p className={styles.tagline}>Memory into matter.</p>
          <p className={styles.description}>Personalized jewelry that gives the memories you carry a form you can wear.</p>
        </div>
        <div data-footer-group=""><FooterLinkGroup title="Discover" links={discoverLinks} className={styles.group} /></div>
        <div data-footer-group=""><FooterLinkGroup title="Client care" links={care} className={styles.group} /></div>
        <div className={styles.privacy} data-footer-group=""><FooterLinkGroup title="Privacy" links={privacyLinks} className={styles.group} /></div>
      </div>
      <div className={styles.legal}>
        <p>{footerCopyright}</p>
        {!silk && backTop}
      </div>
    </div>
  </footer>;
}
