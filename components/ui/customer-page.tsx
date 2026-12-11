import type { ComponentProps, ReactNode } from "react";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowLeft } from "lucide-react";
import { MemoraLogo } from "@/components/ui/memora-logo";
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

export function CustomerPageHeading({ className, description, ...title }: ComponentProps<"h1"> & {
  description?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <h1 {...title} className={cn(customerUi.title, className)} />
      {description && <p className="mt-3 max-w-prose text-sm leading-relaxed text-customer-muted">{description}</p>}
    </div>
  );
}
