import Link from "next/link";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { buttonVariants } from "@/components/ui/button";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const footerLink = cn(buttonVariants({ variant: "customer-tertiary", size: "customer" }), "px-2.5");

export function AccountFooter({ wide = false }: { wide?: boolean } = {}) {
  return (
    <footer className="border-t border-customer-border/25 bg-customer-disabled py-4 text-customer-ink">
      <div className={cn(customerUi.container, wide && "max-w-[1240px]", "flex flex-wrap items-center justify-between gap-x-5 gap-y-1")}>
        <MemoraLogo size="sm" />
        <nav aria-label="Customer footer" className="flex flex-wrap items-center gap-x-1">
          <Link href="/collection" className={footerLink}>
            Collection
          </Link>
          <Link href="/order-status" className={footerLink}>
            Orders
          </Link>
          <Link href="/cart" className={footerLink}>
            Cart
          </Link>
        </nav>
        <p className="text-sm text-customer-muted">
          © 2026 Memora
        </p>
      </div>
    </footer>
  );
}
