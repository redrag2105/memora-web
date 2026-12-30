"use client";

import { StudioSoundProvider } from "@/components/shop/designer/studio/studio-sound";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Navbar } from "./navbar";
import { RouteReveal } from "./route-reveal";
import { storefrontPolicy, storefrontScreenKey } from "@/lib/ui/storefront-navigation";
import { cn } from "@/lib/utils";
import { useCollectionEntry, useStorefrontPresentation, usePendingStorefrontRoute } from "@/components/page-transition-layer";
import { CollectionEntrance } from "@/components/collection/exhibition-interaction";
import { StorefrontRouteLoading } from "./storefront-route-loading";
import { CustomerUtilityFooter } from "./customer-utility-footer";
import { motionTiming, reducedMotionQuery } from "@/lib/motion";
import { LunarMarquee, useLunarCampaign } from "./lunar-campaign";
import { GatewayHandoff } from "@/components/shop/designer/studio-gate/gateway-handoff";
import { StorefrontChromeState, type ActiveChromeScreen } from "./storefront-chrome-state";

export function StorefrontFrame({ children, accountConsultationEnabled }: { children: ReactNode; accountConsultationEnabled: boolean }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [screen, setScreen] = useState<ActiveChromeScreen>();
  const [revealedPassage, setRevealedPassage] = useState<number>();
  const screenKey = storefrontScreenKey(pathname, search);
  const contentKey = pathname === "/profile" ? pathname : screenKey;
  const lunar = useLunarCampaign();
  const pendingHref = usePendingStorefrontRoute();
  const presentation = useStorefrontPresentation();
  const collectionEntry = useCollectionEntry();
  const pendingPath = pendingHref?.split("?", 1)[0];
  const pendingPolicy = pendingPath ? storefrontPolicy(pendingPath) : undefined;
  const isCollectionEntry = pendingPath === "/collection";
  const holdsGateway = pendingPath !== "/design" && pendingPolicy?.immersive && pendingPolicy.render.header !== "none";
  const pendingPassage = Boolean(presentation?.finalFrame && pendingPath);
  const usesDefaultCover = pendingPath && pendingPath !== "/" && !holdsGateway && !isCollectionEntry;
  const nextCover = pendingPassage || usesDefaultCover ? pendingHref : null;
  const passageFrame = presentation && (pathname === presentation.from || pathname === presentation.to ||
    presentation.to.startsWith("/design/new") && (pathname === "/profile" || presentation.to === "/design/new" && pathname.startsWith("/design/new/")))
    ? presentation.finalFrame : undefined;
  const collectionCurtain = presentation?.kind !== "ivory-gateway" && collectionEntry !== "gateway" &&
    (isCollectionEntry || pathname === "/collection" && collectionEntry !== "restore");
  const [transition, setTransition] = useState({ pathname, active: nextCover, exiting: null as string | null, coveredScreen: undefined as string | undefined });
  if (transition.pathname !== pathname || transition.active !== nextCover) {
    const changed = transition.pathname !== pathname;
    const previous = transition.active;
    const coverArrived = changed && previous?.split("?", 1)[0] === pathname;
    setTransition({ pathname, active: nextCover, exiting: nextCover || !coverArrived ? null : previous,
      coveredScreen: changed ? (coverArrived ? screenKey : undefined) : transition.coveredScreen });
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
    window.matchMedia(reducedMotionQuery).matches ? 0 : motionTiming.fast);
    return () => window.clearTimeout(timeout);
  }, [pathname, transition.exiting]);
  const screenState = screen?.key === screenKey ? screen.state : undefined;
  const policy = storefrontPolicy(pathname, screenState);
  const { header, footer } = policy.render;
  const hasFrameFooter = footer === "essential" || footer === "micro";
  // Keep a mounted header in its current presentation until the destination commits.
  const visiblePolicy = skeleton && pendingPolicy && (!policy.render.navbar || !pendingPolicy.render.navbar) ? pendingPolicy : policy;
  const visiblePath = visiblePolicy === policy ? pathname : pendingPath ?? pathname;
  const concealsArrival = Boolean(presentation && passageFrame && pathname !== presentation.from && revealedPassage !== presentation.id);
  return <StudioSoundProvider active={pathname === "/design" || pathname.startsWith("/design/")}>
    <a data-storefront-skip inert={screenState === "gateway-passage" || concealsArrival}
      href={skeleton ? "#storefront-loading" : "#storefront-content"} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-3 focus:z-[95] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-ring-primary">
        Skip to content
    </a>
    {visiblePolicy.render.navbar &&
      <Navbar pathname={visiblePath} presentation={visiblePolicy.render.navbar}
        blocked={screenState === "gateway-passage"} concealed={concealsArrival} />}
    {lunar && policy.campaign && visiblePolicy.render.header !== "none" &&
      <LunarMarquee mode={lunar} obscured={Boolean(skeleton)} home={pathname === "/"} />}
    <div id="storefront-content" tabIndex={-1} inert={Boolean(skeleton || isCollectionEntry)}
      data-concierge-block={screenState === "payment-processing" || screenState === "memory-showcase" || screenState === "gateway-passage"
        || screenState === "authentication" || (pathname === "/profile" && screenState !== "account-ready") || undefined}
      data-header-variant={policy.header.variant} data-footer-variant={policy.footer.variant} className={cn(
      header === "reserved" && "scroll-mt-(--storefront-header-height) bg-customer-page pt-(--storefront-header-height)",
      header === "reserved" && !hasFrameFooter && "[--customer-page-min-height:calc(100dvh_-_var(--storefront-header-height))]",
      hasFrameFooter && "flex min-h-dvh flex-col bg-customer-page [--customer-page-min-height:0px]",
    )}>
      <RouteReveal pathname={pathname} screenKey={contentKey} covered={transition.coveredScreen === screenKey || pathname === "/collection" || pathname === "/design"}
        passage={Boolean(passageFrame)}
        className={cn("min-w-0", hasFrameFooter && "flex flex-1 flex-col [&>main]:flex-1")}>
        <Suspense fallback={<StorefrontRouteLoading pathname={pathname} search={search}
          accountConsultationEnabled={accountConsultationEnabled} />}>
          <StorefrontChromeState.Provider value={setScreen}>{children}</StorefrontChromeState.Provider>
        </Suspense>
      </RouteReveal>
      {hasFrameFooter && <CustomerUtilityFooter variant={footer} checkout={pathname === "/checkout"} />}
    </div>
    {collectionCurtain && <CollectionEntrance arrived={pathname === "/collection"}
      documentEntry={!isCollectionEntry && collectionEntry === "document"} />}
    {presentation && passageFrame && <GatewayHandoff key={presentation.id} passageId={presentation.id} frame={passageFrame}
      pathname={pathname} origin={presentation.from} target={presentation.to} coverReady={pendingPassage && Boolean(skeleton)}
      onFinished={setRevealedPassage} />}
    {(pendingPath === "/" || isCollectionEntry) &&
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[51] h-0.5 bg-ring-accent" role="status">
      <span className="sr-only">{isCollectionEntry ? "Opening collections…" : "Opening home…"}</span>
    </div>}
    {coverPath && <div key={cover} id="storefront-loading" tabIndex={-1} data-page-scroll
      data-route-pending={skeleton} data-storefront-cover={skeleton ? "enter" : "exit"}
      aria-hidden={!skeleton || undefined} inert={!skeleton} className={cn(
      "fixed inset-0 z-[45] overflow-y-auto overscroll-contain",
      !skeleton && "pointer-events-none",
      coverNavbar === "reserved" ? "bg-customer-page pt-(--storefront-header-height)" : "bg-ring-background",
    )}>
      <StorefrontRouteLoading pathname={coverPath} search={new URLSearchParams(coverSearch)}
        accountConsultationEnabled={accountConsultationEnabled} />
    </div>}
  </StudioSoundProvider>;
}
