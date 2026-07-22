import { PROMO_FOOTER } from "@/components/landing/promo-content";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

export function SiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer
      id="contact"
      className={cn(
        tw.footer,
        "relative overflow-hidden px-6 py-10 text-center md:px-16 md:py-12",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-ring-accent/28 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_72%_56%_at_50%_0%,rgba(201,173,122,0.08),transparent_64%)]"
        aria-hidden="true"
      />

      <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center gap-6">
        <p className={tw.footerMark}>BioRing</p>
        <nav
          className="flex flex-wrap items-center justify-center gap-x-7 gap-y-3"
          aria-label="Footer"
        >
          {PROMO_FOOTER.links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={cn(
                tw.label,
                "text-ring-accent/42 transition-colors duration-300 hover:text-ring-accent/82",
              )}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <p className={cn(tw.label, "text-ring-accent/34")}>
          Copyright 2026 BioRing / {PROMO_FOOTER.tagline}
        </p>
      </div>
    </footer>
  );
}
