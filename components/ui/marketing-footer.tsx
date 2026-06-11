import Link from "next/link";

export function MarketingFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-[#e7dfd0] bg-gradient-to-b from-[#fbf8f2] to-[#f6efe4]">
      <div className="pointer-events-none absolute -top-16 right-10 h-36 w-36 rounded-full bg-orchid-main/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 left-10 h-36 w-36 rounded-full bg-[#4a795f]/10 blur-3xl" />

      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-10 md:flex-row md:items-end md:justify-between md:px-10">
        <div>
          <p className="font-serif text-2xl font-bold tracking-tight text-[#1f3a2d]">
            OrchidPal
          </p>
          <p className="mt-2 max-w-md text-sm font-medium text-[#476757]/90">
            Precision care for delicate orchids — where botanical craft meets elegant technology.
          </p>
        </div>

        <div className="flex flex-col gap-3 text-sm font-semibold text-[#385444] md:items-end">
          <div className="flex items-center gap-5">
            <Link href="/shop" className="transition-colors hover:text-orchid-deep">
              Shop
            </Link>
            <Link href="/about" className="transition-colors hover:text-orchid-deep">
              About
            </Link>
            <Link href="/experts" className="transition-colors hover:text-orchid-deep">
              Experts
            </Link>
            <Link href="/blog" className="transition-colors hover:text-orchid-deep">
              Blog
            </Link>
          </div>
          <p className="text-xs tracking-[0.12em] text-[#607a6b] uppercase">
            © 2026 OrchidPal. Designed for Life.
          </p>
        </div>
      </div>
    </footer>
  );
}
