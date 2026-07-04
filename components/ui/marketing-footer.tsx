import Link from "next/link";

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
    <footer className="relative overflow-hidden border-t border-bioring-ink/5 bg-bioring-ivory-dark">
      <div className="pointer-events-none absolute -top-16 right-10 h-36 w-36 rounded-full bg-bioring-gold/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-bioring-rose/10 blur-3xl" />

      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-10 px-6 py-10 md:px-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="font-serif text-2xl font-medium tracking-tight text-bioring-ink">
              BioRing
            </p>
            <p className="mt-2 max-w-md text-sm text-bioring-muted">
              Turn memories into something you can wear — personalized jewelry
              powered by AI and biometric craftsmanship.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-10 gap-y-3 text-sm font-medium text-bioring-charcoal sm:grid-cols-3">
            <Link
              href="/shop"
              className="transition-colors hover:text-bioring-gold-deep"
            >
              Collection
            </Link>
            <Link
              href="/about"
              className="transition-colors hover:text-bioring-gold-deep"
            >
              About
            </Link>
            <Link
              href="/shop/immersive"
              className="transition-colors hover:text-bioring-gold-deep"
            >
              3D Preview
            </Link>
            <Link
              href="/stores"
              className="transition-colors hover:text-bioring-gold-deep"
            >
              Partner Stores
            </Link>
            <Link
              href="/discover"
              className="transition-colors hover:text-bioring-gold-deep"
            >
              Discover
            </Link>
            <Link
              href="/orders"
              className="transition-colors hover:text-bioring-gold-deep"
            >
              Orders
            </Link>
            <Link
              href="/account"
              className="transition-colors hover:text-bioring-gold-deep"
            >
              Account
            </Link>
            <Link
              href="/demo"
              className="transition-colors hover:text-bioring-gold-deep"
            >
              UI Demo
            </Link>
            {sectionLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-bioring-gold-deep"
              >
                {link.label}
              </Link>
            ))}
            {legalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-bioring-gold-deep"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-bioring-ink/5 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs tracking-[0.12em] text-bioring-muted uppercase">
            © 2026 BioRing. Memories, crafted to last.
          </p>
          <p className="text-xs text-bioring-muted">
            Personalized jewelry · AI-assisted design · Secure QR memories
          </p>
        </div>
      </div>
    </footer>
  );
}
