import { customerUi, tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CustomerMasthead, CustomerPageHeading } from "./customer-page";
import { Skeleton } from "./skeleton";
import { CatalogRouteLoading } from "@/components/collection/catalog-route-loading";
import { CollectionSplitLoading } from "@/components/collection/collection-split-loading";
import { CartSkeleton } from "@/components/cart/cart-layout";
import { CheckoutLoading } from "@/components/cart/checkout-loading";
import { OrdersRouteLoading } from "@/components/account/orders/order-gallery-loading";
import { AccountWorkspaceLoading } from "@/components/account/profile/account-workspace-loading";
import { CustomerRouteLoading } from "./customer-route-loading";
import { ClaimsRouteLoading, MemoryRouteLoading } from "@/components/account/account-list-loading";

type AccountLoadingLayout = "conversation" | "form";
const accountPages = new Map<string, { title: string; layout: AccountLoadingLayout }>([
  ["/consultation", { title: "Ring consultation", layout: "conversation" }],
  ["/privacy/requests", { title: "Privacy requests", layout: "form" }],
  ["/privacy/biometrics", { title: "Biometric privacy", layout: "form" }],
]);

const focusedTitles = new Map([
  ["/forgot-password", "Reset your password"],
  ["/account/reset-password", "Choose a new password"],
  ["/auth/error", "Sign in"],
  ["/memory/invitation", "Open a Memory invitation"],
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
    <main className={cn(customerUi.page, "pb-16")}>
      <div className={cn(customerUi.container, "max-w-4xl pt-8 sm:pt-12")}>
        <div className="mb-2 flex h-11 items-center"><Skeleton className="h-4 w-24" /></div>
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
  const blog = pathname === "/blog";
  const sizing = pathname === "/sizing";
  const centered = !sizing;
  return (
    <main role="status" className="min-h-svh bg-ring-background">
      <span className="sr-only">Loading {blog ? "the journal" : sizing ? "the size guide" : "Memora"}…</span>
      <section aria-hidden className={cn(tw.container, "flex flex-col px-5", centered ? "items-center" : "max-w-5xl items-start",
        blog ? "py-24 md:py-32" : sizing ? "pt-20 pb-16" : "min-h-svh justify-center pt-16")}>
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-5 h-[clamp(3rem,8vw,6rem)] w-[min(78%,34rem)]" />
        <Skeleton className="mt-5 h-4 w-[min(65%,27rem)]" />
        {blog && <>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            {[0, 1, 2].map((item) => <Skeleton key={item} className="h-9 w-24 rounded-full" />)}
          </div>
          <div className="mt-10 grid w-full gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((item) => <div key={item} className="grid gap-3">
              <Skeleton className="aspect-[4/3] rounded-xl" />
              <Skeleton className="h-5 w-3/4" />
            </div>)}
          </div>
        </>}
        {sizing && <div className="mt-14 grid w-full gap-6 border-t border-ring-primary/10 pt-10 sm:grid-cols-2">
          <PlaceholderPanel />
          <PlaceholderPanel />
        </div>}
      </section>
    </main>
  );
}

export function StorefrontRouteLoading({ pathname, search }: { pathname: string; search?: Pick<URLSearchParams, "get"> }) {
  if (pathname === "/") return null;
  if (pathname === "/collection") return <CollectionSplitLoading />;
  if (/^\/collection\/[^/]+\/[^/]+$/.test(pathname)) return <CatalogRouteLoading page="piece" />;
  if (pathname.startsWith("/collection/")) return <CatalogRouteLoading page="collection" />;
  if (pathname === "/design/shared") return <CatalogRouteLoading page="shared" />;
  if (pathname.startsWith("/design/")) return <CatalogRouteLoading page="studio" />;
  if (pathname === "/cart") return <CartSkeleton />;
  if (pathname === "/checkout") return <CheckoutLoading />;
  if (pathname === "/order-status") return <OrdersRouteLoading guest={search?.get("view") === "guest"} />;
  if (pathname === "/account/memory") return <MemoryRouteLoading detail={Boolean(search?.get("card"))} />;
  if (pathname === "/account/claims") return <ClaimsRouteLoading detail={Boolean(search?.get("claim"))} guest={search?.get("view") === "guest"} />;
  if (pathname === "/profile") return <AccountWorkspaceLoading />;
  if (pathname === "/profile/guest-orders") return <CustomerRouteLoading label="Guest orders" />;
  if (pathname.startsWith("/orders/")) return <CustomerRouteLoading label={pathname.endsWith("/personalize") ? "Personalization" : "Order details"} />;
  const account = accountPages.get(pathname);
  if (account) return <AccountRouteLoading {...account} />;
  const focused = focusedTitles.get(pathname);
  if (focused) return <main className={customerUi.page}>
    <CustomerMasthead />
    <div className={cn(customerUi.container, "max-w-xl pt-8 sm:pt-12")}>
      <CustomerPageHeading>{focused}</CustomerPageHeading>
      <span className="sr-only" role="status">Loading…</span>
      <PlaceholderPanel className="mt-6 min-h-40" />
    </div>
  </main>;
  return <EditorialRouteLoading pathname={pathname} />;
}
