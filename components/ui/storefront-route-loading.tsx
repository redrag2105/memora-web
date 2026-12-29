import { customerUi, tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CustomerMasthead, CustomerPageHeading } from "./customer-page";
import { Skeleton } from "./skeleton";
import { CatalogRouteLoading } from "@/components/collection/catalog-route-loading";
import { OriginalDesignLoading } from "@/components/shop/designer/atelier-creative";
import { GatewayLoading } from "@/components/shop/designer/studio-gate/gateway-lobby";
import { CustomReferenceLoading } from "@/components/collection/product/custom-reference-loading";
import { CartSkeleton } from "@/components/cart/cart-layout";
import { CheckoutLoading } from "@/components/cart/checkout-loading";
import { OrdersRouteLoading } from "@/components/account/orders/order-gallery-loading";
import { AuthenticationLoading } from "@/components/account/authentication-layout";
import { AccountWorkspaceLoading } from "@/components/account/profile/account-workspace-loading";
import { profileSection } from "@/lib/account-profile-edit";
import { accountDestination, accountEntry } from "@/lib/account-destination";
import { CustomerRouteLoading } from "./customer-route-loading";
import { ClaimsRouteLoading, MemoryRouteLoading } from "@/components/account/account-list-loading";
import { MyDesignsLoading } from "@/components/account/my-designs-loading";
import { StorefrontLink } from "./storefront-link";
import { ArrowLeft } from "lucide-react";
import { BlogHeader } from "@/components/blog/blog-header";
import { SoundwaveStudioLoading } from "@/components/orders/soundwave-studio-layout";
import { personalizationReturn, ringFolioReturn } from "@/lib/orders/order-return";
import { canonicalMyRingsPath, myRingsPath, myRingsTitle } from "@/lib/my-rings-location";

type AccountLoadingLayout = "conversation" | "form";
const accountPages = new Map<string, { title: string; layout: AccountLoadingLayout }>([
  ["/consultation", { title: "Ring consultation", layout: "conversation" }],
  ["/privacy/requests", { title: "Privacy requests", layout: "form" }],
  ["/privacy/biometrics", { title: "Biometric privacy", layout: "form" }],
]);

const focusedTitles = new Map([
  ["/memory/invitation", "Open a Memory invitation"],
]);
const authLoadingMessages = new Map([
  ["/forgot-password", "Opening password recovery…"],
  ["/account/reset-password", "Opening your reset link…"],
  ["/auth/error", "Opening sign-in help…"],
]);

function PlaceholderPanel({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn(customerUi.panel, "grid min-w-0 content-start gap-4", className)}>
      <Skeleton className="h-6 w-40 max-w-full" />
      <Skeleton className="h-4 w-3/4 max-w-72" />
      <Skeleton className="h-4 w-2/3 max-w-56" />
    </div>
  );
}

function AccountRouteLoading({ title, layout }: { title: string; layout: AccountLoadingLayout }) {
  return (
    <main data-route-loading={title} className={cn(customerUi.page, "pb-16")}>
      <div className={cn(customerUi.container, "max-w-4xl pt-8 sm:pt-12")}>
        <StorefrontLink href="/profile" className="mb-2 inline-flex min-h-11 items-center text-sm underline underline-offset-4">My Memora</StorefrontLink>
        <CustomerPageHeading>{title}</CustomerPageHeading>
        <span className="sr-only" role="status">Loading {title.toLowerCase()}…</span>
        <div className="mt-6 grid gap-4">
          <PlaceholderPanel className={cn(layout === "conversation" && "min-h-72", layout === "form" && "min-h-48")} />
          {layout === "conversation" && <Skeleton className="h-14 rounded-full" />}
        </div>
      </div>
    </main>
  );
}

function EditorialRouteLoading({ pathname }: { pathname: string }) {
  if (pathname === "/blog") return <main data-route-loading="Journal" className="min-h-svh bg-ring-background">
    <section className={cn(tw.container, "px-4 py-24 md:py-32")}>
      <BlogHeader />
      <p role="status" className="sr-only">Loading journal articles…</p>
      <div aria-hidden className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((item) => <div key={item} className="grid gap-3">
          <Skeleton className="aspect-[4/3] rounded-xl" />
          <Skeleton className="h-5 w-3/4" />
        </div>)}
      </div>
    </section>
  </main>;
  if (pathname === "/sizing") return <main className="min-h-svh bg-ring-background px-[clamp(1.25rem,5vw,4.5rem)] pt-32 text-ring-primary">
    <section className="mx-auto max-w-5xl">
      <StorefrontLink href="/collection" className={cn(tw.label, "mb-8 inline-flex min-h-11 items-center gap-2 text-ring-primary/55")}>
        <ArrowLeft className="size-3.5" aria-hidden />Back
      </StorefrontLink>
      <p className={cn(tw.label, "mb-5 text-ring-accent")}>Size guide</p>
      <h1 className="max-w-3xl font-serif text-[clamp(2.6rem,6vw,4.4rem)] leading-[0.96] font-medium tracking-[-0.03em]">
        Measure once. <em className="font-normal text-ring-primary/50 italic">Wear forever.</em>
      </h1>
    </section>
  </main>;
  if (pathname === "/about") return <main className="flex min-h-svh items-center justify-center bg-ring-background pt-20 text-ring-primary">
    <section className="relative mx-auto max-w-6xl px-6 py-32 lg:px-8">
      <p data-loading-heading className={cn(tw.label, "mb-8 text-ring-primary/50")}>Our mission</p>
      <h1 className="font-serif text-[clamp(2.5rem,7vw,5.5rem)] leading-[1.08] font-medium tracking-[-0.03em]">
        We believe memory belongs in gold — crafted once, shared only with those you choose.
      </h1>
      <div className="absolute bottom-12 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3">
        <span className={cn(tw.label, "text-ring-primary/40")}>Scroll</span>
        <span aria-hidden className="h-12 w-px bg-ring-primary/15" />
      </div>
    </section>
  </main>;
  return <CustomerRouteLoading label="Memora" />;
}

export function StorefrontRouteLoading({ pathname, search, accountConsultationEnabled = false }: {
  pathname: string; search?: Pick<URLSearchParams, "get">; accountConsultationEnabled?: boolean;
}) {
  if (pathname === "/" || pathname === "/collection") return null;
  if (pathname === "/design") return <GatewayLoading />;
  if (/^\/collection\/[^/]+\/[^/]+$/.test(pathname)) return <CatalogRouteLoading page="piece" path={pathname} />;
  if (pathname.startsWith("/collection/")) return <CatalogRouteLoading page="collection" path={pathname} />;
  if (pathname === "/design/shared") return <CatalogRouteLoading page="shared" />;
  if (pathname === "/design/new" || pathname.startsWith("/design/new/")) return <OriginalDesignLoading />;
  if (pathname.startsWith("/design/custom/")) return <CustomReferenceLoading />;
  if (pathname.startsWith("/design/")) return <CatalogRouteLoading page="studio" path={pathname} studioCollection={search?.get("collection")} studioFrom={search?.get("from")} />;
  if (pathname === "/cart") return <CartSkeleton studioReturn={search?.get("studio")} />;
  if (pathname === "/checkout") return <CheckoutLoading />;
  if (pathname === "/orders") return <OrdersRouteLoading guest={search?.get("view") === "guest"} orderId={search?.get("order") ?? undefined}
    ringOrderId={search?.get("ring") && !search.get("claim") ? search.get("order") ?? undefined : undefined} />;
  if (pathname === "/account/memory") return <MemoryRouteLoading detail={Boolean(search?.get("card"))}
    showcase={!search?.get("mode") && !search?.get("tab")} />;
  if (pathname === "/account/claims") return <ClaimsRouteLoading detail={Boolean(search?.get("claim"))} guest={search?.get("view") === "guest"} />;
  if (pathname === "/profile") {
    const destination = accountDestination(search?.get("next"));
    const entry = accountEntry(search?.get("from"));
    return destination || entry || search?.get("link") || search?.get("step")
      ? <AuthenticationLoading destination={destination} entry={entry} />
      : <AccountWorkspaceLoading consultationEnabled={accountConsultationEnabled} section={profileSection(search?.get("section") ?? undefined)} />;
  }
  if (pathname === "/account/designs") return <MyDesignsLoading />;
  const ringsPath = canonicalMyRingsPath(pathname);
  if (ringsPath) return <CustomerRouteLoading label={ringsPath === myRingsPath ? myRingsTitle : "Ring details"} />;
  const authLoading = authLoadingMessages.get(pathname);
  if (authLoading) {
    return <AuthenticationLoading destination={accountDestination(search?.get("next"))} entry={accountEntry(search?.get("from"))} message={authLoading} />;
  }
  if (pathname === "/profile/guest-orders") return <CustomerRouteLoading label="Guest orders" />;
  const personalization = /^\/orders\/([0-9a-f-]{36})\/personalize$/i.exec(pathname);
  if (personalization) {
    const orderId = personalization[1];
    const engraving = search?.get("editor") === "soundwave";
    const ringId = search?.get(engraving ? "ring" : "upload");
    if (ringId && /^[0-9a-f-]{36}$/i.test(ringId)) {
      const backHref = (engraving ? ringFolioReturn : personalizationReturn)(search?.get("return") ?? undefined, orderId, ringId);
      return <SoundwaveStudioLoading backHref={backHref} ringId={ringId} engraving={engraving} />;
    }
  }
  if (pathname.startsWith("/orders/")) return <CustomerRouteLoading label={pathname.endsWith("/personalize") ? "Personalization" : "Order details"} />;
  const account = accountPages.get(pathname);
  if (account) return <AccountRouteLoading {...account} />;
  const focused = focusedTitles.get(pathname);
  if (focused) return <main data-route-loading={focused} className={customerUi.page}>
    <CustomerMasthead />
    <div className={cn(customerUi.container, "max-w-xl pt-8 sm:pt-12")}>
      <CustomerPageHeading>{focused}</CustomerPageHeading>
      <span className="sr-only" role="status">Loading…</span>
      <PlaceholderPanel className="mt-6 min-h-40" />
    </div>
  </main>;
  return <EditorialRouteLoading pathname={pathname} />;
}
