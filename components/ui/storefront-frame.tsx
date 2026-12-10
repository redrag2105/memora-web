"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "./navbar";
import { SiteFooter } from "./site-footer";
import { RouteReveal } from "./route-reveal";
import { storefrontPolicy } from "@/lib/ui/storefront-navigation";
import { cn } from "@/lib/utils";
import { usePendingStorefrontRoute } from "@/components/page-transition-layer";
import { StorefrontRouteLoading } from "./storefront-route-loading";
import { CustomerUtilityFooter } from "./customer-utility-footer";

export function StorefrontFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const pendingHref = usePendingStorefrontRoute();
  const [pendingPath, pendingSearch] = pendingHref?.split("?", 2) ?? [];
  const skeleton = pendingPath === "/" ? null : pendingPath;
  const policy = storefrontPolicy(pathname);
  const { navbar, footer } = policy;
  const hasFrameFooter = footer === "frame" || footer === "utility";
  const visiblePath = skeleton ?? pathname;
  const visibleNavbar = storefrontPolicy(visiblePath).navbar;
  return <>
    {visibleNavbar !== "none" && <>
      <a href={skeleton ? "#storefront-loading" : "#storefront-content"} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-3 focus:z-[95] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-ring-primary">
        Skip to content
      </a>
      <Navbar pathname={visiblePath} />
    </>}
    <div id="storefront-content" tabIndex={-1} inert={Boolean(skeleton)} className={cn(
      navbar === "reserved" && "scroll-mt-16 bg-customer-page pt-16",
      navbar === "reserved" && !hasFrameFooter && "[--customer-page-min-height:calc(100dvh-4rem)]",
      hasFrameFooter && "flex min-h-dvh flex-col bg-customer-page [--customer-page-min-height:0px]",
    )}>
      <RouteReveal pathname={pathname} account={footer === "utility"}
        className={cn("min-w-0", hasFrameFooter && "flex flex-1 flex-col [&>main]:flex-1")}>
        {children}
      </RouteReveal>
      {policy.footer === "frame" && <SiteFooter animate={false} curveFill={policy.footerCurveFill} />}
      {footer === "utility" && <CustomerUtilityFooter />}
    </div>
    {pendingPath === "/" && <div className="pointer-events-none fixed inset-x-0 top-0 z-[51] h-0.5 bg-ring-accent" role="status">
      <span className="sr-only">Opening home…</span>
    </div>}
    {skeleton && <div id="storefront-loading" tabIndex={-1} data-route-pending={skeleton} className={cn(
      "fixed inset-0 z-[45] overflow-y-auto overscroll-contain",
      visibleNavbar === "reserved" ? "bg-customer-page pt-16" : "bg-ring-background",
    )}>
      <StorefrontRouteLoading pathname={skeleton} search={new URLSearchParams(pendingSearch)} />
    </div>}
  </>;
}
