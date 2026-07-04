import { PROMO_FOOTER } from "@/components/landing/promo-content";

export function SiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer
      id="contact"
      className={`bioring-footer px-6 py-16 text-center md:px-16 md:py-20 ${className}`}
    >
      <p className="bioring-footer-mark mb-6">BioRing</p>
      <nav
        className="mb-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3"
        aria-label="Footer"
      >
        {PROMO_FOOTER.links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="bioring-label text-ring-accent/45 transition-colors hover:text-ring-accent"
          >
            {link.label}
          </a>
        ))}
      </nav>
      <p className="bioring-label text-ring-accent/40">
        © 2026 · {PROMO_FOOTER.tagline}
      </p>
    </footer>
  );
}
