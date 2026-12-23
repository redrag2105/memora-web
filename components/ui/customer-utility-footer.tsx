import { MemoraBrandLogo } from "./memora-brand-logo";
import { FooterLinkGroup, footerCopyright } from "./footer-navigation";
import { privacyLinks, storefrontCareLinks } from "@/lib/ui/storefront-links";
import { useStorefrontSupport } from "./storefront-support";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import styles from "./customer-utility-footer.module.css";

export function CustomerUtilityFooter({ variant, checkout = false }: { variant: "essential" | "micro"; checkout?: boolean }) {
  const care = storefrontCareLinks(useStorefrontSupport());
  const group = cn("grid content-start [&>p]:mb-0.5 [&>p]:font-semibold [&>p]:text-customer-ink",
    "[&_a]:inline-flex [&_a]:min-h-11 sm:[&_a]:min-h-8 [&_a]:w-fit [&_a]:items-center [&_a]:rounded-sm [&_a]:underline-offset-4",
    "[&_a:hover]:text-customer-ink [&_a:hover]:underline [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-ring-primary");
  const target = checkout ? "_blank" : undefined;
  if (variant === "micro") return <footer data-storefront-footer="micro" className={cn(styles.footer, "border-t border-customer-border/30 bg-customer-page text-sm text-customer-muted")}>
    <div className={cn(customerUi.container, "flex flex-wrap items-center justify-between gap-x-6 py-2")}>
      <p className="text-xs">{footerCopyright}</p>
      <FooterLinkGroup title="Privacy" links={privacyLinks} target={target}
        className={cn(group, "[&>p]:sr-only [&>ul]:flex [&>ul]:flex-wrap [&>ul]:gap-x-4")} />
    </div>
  </footer>;
  return (
    <footer data-storefront-footer="essential" className={cn(styles.footer, "border-t border-customer-border/35 bg-ring-background-warm/70 text-sm text-customer-muted")}>
      <div className={cn(customerUi.container, "grid gap-x-8 gap-y-5 py-6 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:py-7")}>
        <div className="min-w-0">
          <MemoraBrandLogo variant="ocean" layout="wordmark" size="sm" />
          <p className="mt-1 text-xs">{footerCopyright}</p>
        </div>
        <FooterLinkGroup title="Client care" links={care} className={group} />
        <FooterLinkGroup title="Privacy" links={privacyLinks} className={group} />
      </div>
    </footer>
  );
}
