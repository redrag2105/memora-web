import { StorefrontLink } from "./storefront-link";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const links = [
  { href: "/sizing", label: "Size guide" },
  { href: "/privacy/biometrics", label: "Biometric privacy" },
  { href: "/privacy/requests", label: "Privacy requests" },
];

export function CustomerUtilityFooter() {
  return (
    <footer data-storefront-footer="utility" className="border-t border-customer-border/35 bg-customer-page text-sm text-customer-muted">
      <div className={cn(customerUi.container, "flex max-w-[1180px] flex-wrap items-center justify-between gap-x-6 py-2.5")}>
        <p className="py-1">© 2026 Memora</p>
        <nav aria-label="Customer footer" className="flex flex-wrap gap-x-4 sm:gap-x-6">
          {links.map(({ href, label }) => <StorefrontLink key={href} href={href}
            className={cn(customerUi.focus, "inline-flex min-h-11 items-center rounded-sm underline-offset-4 hover:text-customer-ink hover:underline")}>
            {label}
          </StorefrontLink>)}
        </nav>
      </div>
    </footer>
  );
}
