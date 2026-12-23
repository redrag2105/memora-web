import { MemoraBrandLogo } from "./memora-brand-logo";
import { FooterLinkGroup, footerCopyright } from "./footer-navigation";
import { clientCareLinks, privacyLinks, storefrontLinks } from "@/lib/ui/storefront-links";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export function CustomerUtilityFooter({ checkout = false, consultation = false }: { checkout?: boolean; consultation?: boolean }) {
  const care = consultation ? [...clientCareLinks, storefrontLinks.consultation] : clientCareLinks;
  const group = cn("grid content-start [&>p]:mb-0.5 [&>p]:font-semibold [&>p]:text-customer-ink",
    "[&_a]:inline-flex [&_a]:min-h-11 sm:[&_a]:min-h-8 [&_a]:w-fit [&_a]:items-center [&_a]:rounded-sm [&_a]:underline-offset-4",
    "[&_a:hover]:text-customer-ink [&_a:hover]:underline [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-ring-primary");
  return (
    <footer data-storefront-footer="utility" className="border-t border-customer-border/35 bg-ring-background-warm/70 text-sm text-customer-muted">
      <div className={cn(customerUi.container, "grid gap-x-8 gap-y-5 py-6 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:py-7")}>
        <div className="min-w-0">
          <MemoraBrandLogo variant="ocean" layout="wordmark" size="sm" />
          <p className="mt-1 text-xs">{footerCopyright}</p>
        </div>
        <FooterLinkGroup title="Client care" links={care} className={group} target={checkout ? "_blank" : undefined} />
        <FooterLinkGroup title="Privacy" links={privacyLinks} className={group} target={checkout ? "_blank" : undefined} />
      </div>
    </footer>
  );
}
