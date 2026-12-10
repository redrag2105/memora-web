"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

type DesignCodeLookupProps = {
  className?: string;
};

export function DesignCodeLookup({ className }: DesignCodeLookupProps) {
  return (
    <Link
      href="/order-status"
      data-hero-cta
      className={buttonVariants({ variant: "customer-inverse-secondary", size: "customer-lg",
        className: `min-w-[220px] max-sm:min-w-full ${className ?? ""}` })}
    >
      View my Orders
      <ArrowRight aria-hidden />
    </Link>
  );
}
