import Link from "next/link";
import { BioringLogo } from "@/components/ui/bioring-logo";

export function AccountFooter() {
  return (
    <footer className="border-t border-ring-primary/8 bg-[#f4ede3] px-5 py-7 text-ring-primary sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 sm:flex-row">
        <BioringLogo size="sm" />
        <nav className="flex items-center gap-6 font-sans text-[9px] tracking-[0.2em] text-ring-primary/52 uppercase">
          <Link href="/collection" className="hover:text-ring-primary">
            Collection
          </Link>
          <Link href="/order-status" className="hover:text-ring-primary">
            Orders
          </Link>
          <Link href="/cart" className="hover:text-ring-primary">
            Cart
          </Link>
        </nav>
        <p className="font-sans text-[9px] tracking-[0.18em] text-ring-primary/38 uppercase">
          © 2026 BioRing
        </p>
      </div>
    </footer>
  );
}
