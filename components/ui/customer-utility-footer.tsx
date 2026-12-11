import { StorefrontLink } from "./storefront-link";
import { MemoraLogo } from "./memora-logo";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

const groups = [
  { title: "Customer care", links: [
    { href: "/order-status", label: "Track an order" },
    { href: "/sizing", label: "Ring size guide" },
    { href: "/#contact", label: "Contact Memora" },
  ] },
  { title: "Privacy", links: [
    { href: "/privacy/biometrics", label: "Biometric privacy" },
    { href: "/privacy/requests", label: "Privacy requests" },
  ] },
];

export function CustomerUtilityFooter({ checkout = false }: { checkout?: boolean }) {
  const linkProps = checkout ? { target: "_blank", rel: "noopener" } : {};
  return (
    <footer data-storefront-footer="utility" className="border-t border-customer-border/35 bg-ring-background-warm/70 text-sm text-customer-muted">
      <div className={cn(customerUi.container, "grid gap-x-8 gap-y-5 py-6 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:py-7")}>
        <div className="min-w-0">
          {checkout ? <span className="font-serif text-[1.65rem] leading-tight text-customer-ink">Memora</span> : <MemoraLogo size="sm" showMark={false} />}
          <p className="mt-1 text-xs">© 2026 Memora</p>
        </div>
        {groups.map(({ title, links }) => <nav key={title} aria-label={title} className="grid content-start">
          <p className="mb-0.5 font-semibold text-customer-ink">{title}</p>
          {links.map(({ href, label }) => <StorefrontLink key={href} href={href} {...linkProps}
            aria-label={checkout ? `${label} (opens in a new tab)` : undefined}
            className={cn(customerUi.focus, "inline-flex min-h-8 w-fit items-center rounded-sm underline-offset-4 hover:text-customer-ink hover:underline")}>
            {label}
          </StorefrontLink>)}
        </nav>)}
      </div>
    </footer>
  );
}
