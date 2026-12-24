"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Navbar } from "./navbar";
import { RouteReveal } from "./route-reveal";
import { storefrontPolicy, storefrontScreenKey } from "@/lib/ui/storefront-navigation";
import { cn } from "@/lib/utils";
import { useStorefrontPresentation, usePendingStorefrontRoute } from "@/components/page-transition-layer";
import { StorefrontRouteLoading } from "./storefront-route-loading";
import { CustomerUtilityFooter } from "./customer-utility-footer";
import { motionTiming, reducedMotionQuery, storefrontMotion } from "@/lib/motion";
import { LunarMarquee, useLunarCampaign } from "./lunar-campaign";
import { GatewayHandoff } from "@/components/shop/designer/studio-gate/gateway-handoff";
import { StorefrontChromeState, type ActiveChromeScreen } from "./storefront-chrome-state";

export function StorefrontFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [screen, setScreen] = useState<ActiveChromeScreen>();
  const [revealedPassage, setRevealedPassage] = useState<number>();
  const lunar = useLunarCampaign();
  const pendingHref = usePendingStorefrontRoute();
  const presentation = useStorefrontPresentation();
  const pendingPath = pendingHref?.split("?", 1)[0];
  const pendingPolicy = pendingPath ? storefrontPolicy(pendingPath) : undefined;
  const isCollectionEntry = pendingPath === "/collection";
  const holdsGateway = pendingPolicy?.immersive && pendingPolicy.render.header !== "none";
  const nextCover = pendingPath && pendingPath !== "/" && !holdsGateway && !isCollectionEntry &&
    presentation?.kind !== "ivory-gateway" ? pendingHref : null;
  const passageFrame = presentation && (pathname === presentation.from || pathname === presentation.to ||
    presentation.to === "/design/new" && (pathname.startsWith("/design/new/") || pathname === "/profile"))
    ? presentation.finalFrame : undefined;
  const [transition, setTransition] = useState({ pathname, active: nextCover, exiting: null as string | null, covered: false });
  if (transition.pathname !== pathname || transition.active !== nextCover) {
    const changed = transition.pathname !== pathname;
    const previous = transition.active;
    setTransition({ pathname, active: nextCover, exiting: nextCover ? null : previous,
      covered: changed ? previous?.split("?", 1)[0] === pathname : transition.covered });
  }
  const cover = nextCover ?? transition.exiting;
  const [coverPath, coverSearch] = cover?.split("?", 2) ?? [];
  const skeleton = nextCover ? pendingPath : undefined;
  const coverNavbar = coverPath ? storefrontPolicy(coverPath).render.header : undefined;

  useEffect(() => {
    if (!transition.exiting) return;
    const exiting = transition.exiting;
    const timeout = window.setTimeout(() => setTransition((current) =>
      current.exiting === exiting ? { ...current, exiting: null } : current),
    window.matchMedia(reducedMotionQuery).matches || storefrontMotion(pathname) === "transaction" ? 0 : motionTiming.fast);
    return () => window.clearTimeout(timeout);
  }, [pathname, transition.exiting]);
  const screenState = screen?.key === storefrontScreenKey(pathname, search) ? screen.state : undefined;
  const policy = storefrontPolicy(pathname, screenState);
  const { header, footer } = policy.render;
  const hasFrameFooter = footer === "essential" || footer === "micro";
  // Keep a mounted header in its current presentation until the destination commits.
  const visiblePolicy = skeleton && pendingPolicy && (!policy.render.navbar || !pendingPolicy.render.navbar) ? pendingPolicy : policy;
  const visiblePath = visiblePolicy === policy ? pathname : pendingPath ?? pathname;
  const concealsArrival = Boolean(presentation && passageFrame && pathname !== presentation.from && revealedPassage !== presentation.id);
  return <>
    <a data-storefront-skip inert={screenState === "gateway-passage" || concealsArrival}
      href={skeleton ? "#storefront-loading" : "#storefront-content"} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-3 focus:z-[95] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-ring-primary">
        Skip to content
    </a>
    {visiblePolicy.render.navbar &&
      <Navbar pathname={visiblePath} presentation={visiblePolicy.render.navbar}
        blocked={screenState === "gateway-passage"} concealed={concealsArrival} />}
    {lunar && policy.campaign && visiblePolicy.render.header !== "none" &&
      <LunarMarquee mode={lunar} obscured={Boolean(skeleton)} home={pathname === "/"} />}
    <div id="storefront-content" tabIndex={-1} inert={Boolean(skeleton)}
      data-concierge-block={screenState === "payment-processing" || screenState === "memory-showcase" || screenState === "gateway-passage"
        || screenState === "authentication" || (pathname === "/profile" && screenState !== "account-ready") || undefined}
      data-header-variant={policy.header.variant} data-footer-variant={policy.footer.variant} className={cn(
      header === "reserved" && "scroll-mt-(--storefront-header-height) bg-customer-page pt-(--storefront-header-height)",
      header === "reserved" && !hasFrameFooter && "[--customer-page-min-height:calc(100dvh_-_var(--storefront-header-height))]",
      hasFrameFooter && "flex min-h-dvh flex-col bg-customer-page [--customer-page-min-height:0px]",
    )}>
      <Suspense>
        <RouteReveal pathname={pathname} covered={transition.covered || pathname === "/collection"}
          passage={Boolean(passageFrame)}
          className={cn("min-w-0", hasFrameFooter && "flex flex-1 flex-col [&>main]:flex-1")}>
          <StorefrontChromeState.Provider value={setScreen}>{children}</StorefrontChromeState.Provider>
        </RouteReveal>
      </Suspense>
      {hasFrameFooter && <CustomerUtilityFooter variant={footer} checkout={pathname === "/checkout"} />}
    </div>
    {presentation && passageFrame && <GatewayHandoff key={presentation.id} passageId={presentation.id} frame={passageFrame}
      pathname={pathname} origin={presentation.from} target={presentation.to} onFinished={setRevealedPassage} />}
    {(pendingPath === "/" || pendingPath === "/design" || isCollectionEntry && !passageFrame) &&
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[51] h-0.5 bg-ring-accent" role="status">
      <span className="sr-only">{isCollectionEntry ? "Opening collections…" : pendingPath === "/design" ? "Opening Studio…" : "Opening home…"}</span>
    </div>}
    {coverPath && <div key={cover} id="storefront-loading" tabIndex={-1} data-page-scroll
      data-route-pending={skeleton} data-storefront-cover={skeleton ? "enter" : "exit"}
      aria-hidden={!skeleton || undefined} inert={!skeleton} className={cn(
      "fixed inset-0 z-[45] overflow-y-auto overscroll-contain",
      !skeleton && "pointer-events-none",
      coverNavbar === "reserved" ? "bg-customer-page pt-(--storefront-header-height)" : "bg-ring-background",
    )}>
      <StorefrontRouteLoading pathname={coverPath} search={new URLSearchParams(coverSearch)} />
    </div>}
  </>;
}
