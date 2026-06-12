import Link from "next/link";

export function MarketingFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-bioring-ink/5 bg-bioring-ivory-dark">
      <div className="pointer-events-none absolute -top-16 right-10 h-36 w-36 rounded-full bg-bioring-gold/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-bioring-rose/10 blur-3xl" />

      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-10 md:flex-row md:items-end md:justify-between md:px-10">
        <div>
          <p className="font-serif text-2xl font-medium tracking-tight text-bioring-ink">
            BioRing
          </p>
          <p className="mt-2 max-w-md text-sm text-bioring-muted">
            Turn memories into something you can wear — personalized jewelry
            powered by AI and biometric craftsmanship.
          </p>
        </div>

        <div className="flex flex-col gap-3 text-sm font-medium text-bioring-charcoal md:items-end">
          <div className="flex items-center gap-5">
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
          </div>
          <p className="text-xs tracking-[0.12em] text-bioring-muted uppercase">
            © 2026 BioRing. Memories, crafted to last.
          </p>
        </div>
      </div>
    </footer>
  );
}
