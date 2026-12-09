"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "./navbar";
import { SiteFooter } from "./site-footer";
import { RouteReveal } from "./route-reveal";
import { storefrontPolicy } from "@/lib/ui/storefront-navigation";
import { cn } from "@/lib/utils";
import { usePendingStorefrontRoute } from "@/components/page-transition-layer";
import { CollectionSplitLoading } from "@/components/collection/collection-split-loading";

export function StorefrontFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const skeleton = usePendingStorefrontRoute();
  const policy = storefrontPolicy(pathname);
  const { navbar, footer } = policy;
  const visiblePath = skeleton ? "/collection" : pathname;
  const visibleNavbar = storefrontPolicy(visiblePath).navbar;
  return <>
    {visibleNavbar !== "none" && <>
      <a href={skeleton ? "#storefront-loading" : "#storefront-content"} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-3 focus:z-[95] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-ring-primary">
        Skip to content
      </a>
      <Navbar pathname={visiblePath} />
    </>}
    <div id="storefront-content" tabIndex={-1} inert={Boolean(skeleton)} className={cn(
      navbar === "reserved" && "scroll-mt-16 bg-ring-background pt-16",
      navbar === "reserved" && footer !== "frame" && "[--customer-page-min-height:calc(100dvh-4rem)]",
      footer === "frame" && "flex min-h-dvh flex-col bg-customer-page [--customer-page-min-height:0px]",
    )}>
      <RouteReveal pathname={pathname} className={cn("min-w-0", footer === "frame" && "flex flex-1 flex-col [&>main]:flex-1")}>
        {children}
      </RouteReveal>
      {policy.footer === "frame" && <SiteFooter animate={false} curveFill={policy.footerCurveFill} />}
    </div>
    {skeleton && <div id="storefront-loading" tabIndex={-1} data-route-pending="/collection" className={cn(
      "fixed inset-0 z-[45] overflow-y-auto overscroll-contain bg-ring-background",
      visibleNavbar === "reserved" && "pt-16",
    )}>
      <CollectionSplitLoading />
    </div>}
  </>;
}
