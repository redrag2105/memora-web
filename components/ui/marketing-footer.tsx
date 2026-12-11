import { StorefrontLink as Link } from "@/components/ui/storefront-link";

const sectionLinks = [
  { label: "Story", href: "/#story" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Packages", href: "/#packages" },
  { label: "Memory", href: "/#memory" },
  { label: "FAQ", href: "/#faq" },
];

const legalLinks = [
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Warranty", href: "/warranty" },
  { label: "Biometrics", href: "/privacy/biometrics" },
];

export function MarketingFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-ring-primary/5 bg-ring-background-warm">
      <div className="pointer-events-none absolute -top-16 right-10 h-36 w-36 rounded-full bg-ring-accent/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-ring-accent-soft/10 blur-3xl" />

      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-10 px-6 py-10 md:px-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="font-serif text-2xl font-medium tracking-tight text-ring-primary">
              Memora
            </p>
            <p className="mt-2 max-w-md text-sm text-shop-muted">
              Turn memories into something you can wear — personalized jewelry
              powered by AI and biometric craftsmanship.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-10 gap-y-3 text-sm font-medium text-shop-body sm:grid-cols-3">
            <Link
              href="/collection"
              className="transition-colors hover:text-ring-accent"
            >
              Collection
            </Link>
            <Link
              href="/about"
              className="transition-colors hover:text-ring-accent"
            >
              About
            </Link>
            {sectionLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-ring-accent"
              >
                {link.label}
              </Link>
            ))}
            {legalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-ring-accent"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-ring-primary/5 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs tracking-[0.12em] text-shop-muted uppercase">
            © 2026 Memora. Memories, crafted to last.
          </p>
          <p className="text-xs text-shop-muted">
            Personalized jewelry · AI-assisted design · Secure QR memories
          </p>
        </div>
      </div>
    </footer>
  );
}
