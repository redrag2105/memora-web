"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "./navbar";
import { SiteFooter } from "./site-footer";
import { RouteReveal } from "./route-reveal";
import { storefrontPolicy } from "@/lib/ui/storefront-navigation";
import { cn } from "@/lib/utils";

export function StorefrontFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const policy = storefrontPolicy(pathname);
  const { navbar, footer } = policy;
  return <>
    {navbar !== "none" && <>
      <a href="#storefront-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-3 focus:z-[95] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-ring-primary">
        Skip to content
      </a>
      <Navbar pathname={pathname} />
    </>}
    <div id="storefront-content" tabIndex={-1} className={cn(
      navbar === "reserved" && "scroll-mt-16 bg-ring-background pt-16",
      navbar === "reserved" && footer !== "frame" && "[--customer-page-min-height:calc(100dvh-4rem)]",
      footer === "frame" && "flex min-h-dvh flex-col bg-customer-page [--customer-page-min-height:0px]",
    )}>
      <RouteReveal pathname={pathname} className={cn("min-w-0", footer === "frame" && "flex flex-1 flex-col [&>main]:flex-1")}>
        {children}
      </RouteReveal>
      {policy.footer === "frame" && <SiteFooter animate={false} curveFill={policy.footerCurveFill} />}
    </div>
  </>;
}
