import { SiteFooter, type SiteFooterContent } from "@/components/ui/site-footer";

const collectionFooter: SiteFooterContent = {
  title: "Find your fit.",
  description: "Find your ring size and explore the forms, finishes, and engravings that make a ring yours.",
  action: { href: "/sizing", label: "Ring sizing" },
  links: [
    { href: "/#atelier", label: "Design a ring" },
    { href: "/#capabilities", label: "Fingerprint & SoundWave" },
    { href: "/about", label: "About Memora" },
    { href: "/order-status", label: "My orders" },
  ],
};

export function CollectionFooter({ curveFill = "var(--luminous-porcelain)", darkCurve = false }: {
  curveFill?: string; darkCurve?: boolean;
}) {
  return <SiteFooter curveFill={curveFill} darkCurve={darkCurve} ambientGlow={false} animate={false} luminous content={collectionFooter} />;
}
