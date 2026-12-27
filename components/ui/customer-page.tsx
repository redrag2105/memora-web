import type { ComponentProps, ReactNode } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowLeft } from "lucide-react";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { MemoraBrandLogo } from "@/components/ui/memora-brand-logo";
import { buttonVariants } from "@/components/ui/button";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export function CustomerMasthead({ back }: { back?: { href: string; label: string } }) {
  return (
    <header className="border-b border-customer-border/25">
      <div className={cn(customerUi.container, "flex max-w-5xl flex-wrap items-center justify-between gap-x-5 gap-y-1 py-3")}>
        <Link href="/" aria-label="Memora home" className={cn(customerUi.focus, "inline-flex min-h-11 items-center rounded-sm")}>
          <MemoraLogo />
        </Link>
        {back && (
          <Link href={back.href} className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" })}>
            <ArrowLeft aria-hidden /> {back.label}
          </Link>
        )}
      </div>
    </header>
  );
}

export function CustomerPageHeading({ className, description, descriptionClassName, ...title }: ComponentProps<"h1"> & {
  description?: ReactNode;
  descriptionClassName?: string;
}) {
  return (
    <div className="min-w-0">
      <h1 {...title} className={cn(customerUi.title, className)} />
      {description && <p className={cn("mt-3 max-w-prose text-sm leading-relaxed text-customer-muted", descriptionClassName)}>{description}</p>}
    </div>
  );
}

export function FocusedCustomerPage({ children, back }: { children: ReactNode; back?: { href: string; label: string } }) {
  return <main className={cn(customerUi.page, "bg-customer-page")}>
    <CustomerMasthead back={back} />
    <div className="mx-auto grid w-full max-w-xl gap-5 px-5 py-10 sm:px-8 sm:py-14">{children}</div>
  </main>;
}

export function CustomerRecovery({ title, description, children, error }: {
  title: string; description: string; children?: ReactNode; error?: boolean;
}) {
  return <main data-storefront-route-error className={cn(customerUi.page, "grid place-items-center px-5 py-12 sm:py-16")}>
    <section className="grid w-full max-w-md justify-items-center gap-5 rounded-2xl border border-customer-border/35 bg-customer-surface px-5 py-8 text-center sm:px-9 sm:py-10">
      <MemoraBrandLogo variant="ocean" size="sm" decorative />
      <CustomerPageHeading className="text-4xl font-medium leading-none sm:text-5xl">{title}</CustomerPageHeading>
      <p role={error ? "alert" : undefined} className="max-w-[36ch] text-sm leading-relaxed text-customer-muted sm:text-base">{description}</p>
      {children && <div className="flex flex-wrap justify-center gap-2">{children}</div>}
    </section>
  </main>;
}
