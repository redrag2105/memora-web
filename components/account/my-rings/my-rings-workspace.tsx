"use client";

import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AccountPageShell, accountListTitle } from "@/components/account/account-page-shell";
import { OrderRingThumbnail } from "@/components/account/orders/order-journal-row";
import { Button } from "@/components/ui/button";
import { CustomerAccess } from "@/components/ui/customer-access";
import { CustomerState } from "@/components/ui/customer-feedback";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { CustomerRouteLoading } from "@/components/ui/customer-route-loading";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import { claimPageHref } from "@/lib/account-claims";
import { accountSignInHref } from "@/lib/account-destination";
import { galleryOrderDate } from "@/lib/orders/order-gallery-query";
import { ringServiceRequestHref, readOwnedRingCollection, readOwnedRingDetail, warrantyLabel, type OwnedRing, type OwnedRingCollection } from "@/lib/my-rings";
import { myRingsHref, myRingsPath, myRingsTitle, physicalRingHref } from "@/lib/my-rings-location";
import { MyRingsTheatre } from "./my-rings-theatre";

type View = { state: "loading" | "signed-out" | "missing" }
  | { state: "unavailable"; signedIn?: boolean }
  | { state: "collection"; collection: OwnedRingCollection }
  | { state: "detail"; ring: OwnedRing };

async function readMyRings(id: string | undefined, signal: AbortSignal): Promise<View> {
  const account = await accountClient.session();
  signal.throwIfAborted();
  if (account.state === "signed-out") return { state: "signed-out" };
  const query = id ? `?${new URLSearchParams({ physical: id })}` : "";
  const response = await fetch(`/api/account/jewelry${query}`, {
    signal, cache: "no-store", credentials: "same-origin", redirect: "error",
  });
  if (response.status === 401) return { state: "signed-out" };
  if (id && (response.status === 403 || response.status === 404)) return { state: "missing" };
  if (!response.ok) return { state: "unavailable", signedIn: true };
  const payload: unknown = await response.json();
  if (id) {
    const ring = readOwnedRingDetail(payload, account.account.id, id);
    return ring ? { state: "detail", ring } : { state: "missing" };
  }
  const collection = readOwnedRingCollection(payload, account.account.id);
  return collection ? { state: "collection", collection } : { state: "unavailable", signedIn: true };
}

function useMyRingsView(physicalId?: string) {
  const [view, setView] = useState<View>({ state: "loading" });
  const [keepSelection, setKeepSelection] = useState(true);
  const request = useRef<AbortController | null>(null);

  const load = useCallback(() => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    function accept(next: View) {
      if (!controller.signal.aborted) setView(next);
    }
    void readMyRings(physicalId, controller.signal).then(accept, () => accept({ state: "unavailable" }));
  }, [physicalId]);

  const retry = useCallback(() => {
    setView({ state: "loading" });
    load();
  }, [load]);

  useEffect(() => {
    function resetAccount() {
      setKeepSelection(false);
      if (!physicalId && new URLSearchParams(window.location.search).has("selected")) {
        window.history.replaceState(null, "", myRingsPath);
      }
      retry();
    }
    function accountChanged(event: MessageEvent<unknown>) {
      if (event.data === accountSessionChanged) resetAccount();
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) retry();
    }
    function visibilityChanged() {
      if (document.visibilityState === "visible") retry();
      else {
        request.current?.abort();
        setView({ state: "loading" });
      }
    }
    const channel = getAccountSessionChannel();
    channel?.addEventListener("message", accountChanged);
    window.addEventListener(accountSessionChanged, resetAccount);
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", visibilityChanged);
    load();
    return () => {
      request.current?.abort();
      channel?.removeEventListener("message", accountChanged);
      window.removeEventListener(accountSessionChanged, resetAccount);
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", visibilityChanged);
    };
  }, [load, physicalId, retry]);

  return { view, retry, keepSelection };
}

function RingDetail({ ring }: { ring: OwnedRing }) {
  const careHeading = useRef<HTMLHeadingElement>(null);
  const { care } = ring;
  const coverage = care.access === "granted" ? care.warranty : undefined;
  const spec = [ring.material, ring.size && `Size ${ring.size}`].filter(Boolean).join(" · ");

  useEffect(() => {
    if (window.location.hash !== "#care") return;
    const heading = careHeading.current;
    heading?.scrollIntoView({ block: "start", behavior: "instant" });
    heading?.focus({ preventScroll: true });
  }, [ring.physicalId]);

  return <>
    <div className="mt-2 flex flex-wrap items-center gap-4">
      {ring.preview && <div className="w-20 shrink-0">
        <OrderRingThumbnail design={ring.preview} materialName={ring.material} exhibition />
        <p className="text-xs text-customer-muted">Design preview</p>
      </div>}
      <div className="min-w-0 wrap-anywhere">
        <p className="font-semibold">{ring.displaySerial}</p>
        {spec && <p className="text-sm text-customer-muted">{spec}</p>}
        {ring.receivedAt && <p className="text-sm text-customer-muted">
          Received <time dateTime={ring.receivedAt}>{galleryOrderDate.format(new Date(ring.receivedAt))}</time>
        </p>}
        {ring.provenance === "gift" && <p className="text-sm text-customer-muted">Verified gift</p>}
      </div>
    </div>
    <section aria-labelledby="care" className="mt-7 grid gap-2 border-t border-customer-border/55 pt-5">
      <h2 id="care" ref={careHeading} tabIndex={-1} className="scroll-mt-[calc(var(--storefront-header-height,4rem)+1rem)] text-xl font-semibold">Warranty &amp; care</h2>
      <p>{care.access === "suspended" ? "Care access suspended" : warrantyLabel(coverage)}</p>
      {coverage && "until" in coverage && <p className="text-sm text-customer-muted">
        {coverage.status === "active" ? "Until" : "Expired"}{" "}<time dateTime={coverage.until}>{new Intl.DateTimeFormat("en-GB", {
          dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh",
        }).format(new Date(coverage.until))}</time>
      </p>}
      {care.access === "granted" && care.maintenance && <p className="text-sm text-customer-muted">{care.maintenance}</p>}
      {care.access === "granted" && care.request && <Button asChild variant="customer-secondary" size="customer" className="w-fit">
        <StorefrontLink href={ringServiceRequestHref(care.request)}>View service request</StorefrontLink>
      </Button>}
    </section>
    {(ring.orderItemHref || ring.memory) && <div className="mt-4 flex flex-wrap gap-2">
      {ring.orderItemHref && <Button asChild variant="customer-tertiary" size="customer"><StorefrontLink href={ring.orderItemHref}>View order item</StorefrontLink></Button>}
      {ring.memory && <Button asChild variant="customer-tertiary" size="customer"><StorefrontLink href={ring.memory.href}>Open Digital Memory</StorefrontLink></Button>}
    </div>}
  </>;
}

function MyRingsShell({ children, detail, title, back, showServices, heading }: {
  children: ReactNode; detail: boolean; title: string; back?: string; showServices?: boolean;
  heading?: (node: HTMLHeadingElement | null) => void;
}) {
  return <AccountPageShell detail={detail}>
    {detail && <Button asChild variant="customer-tertiary" size="customer" className="-ml-2 px-2">
      <StorefrontLink href={back ?? myRingsPath}><ArrowLeft aria-hidden />{myRingsTitle}</StorefrontLink>
    </Button>}
    <header className="flex flex-wrap items-center justify-between gap-3 pt-3 pb-4 sm:pt-5 sm:pb-5">
      <CustomerPageHeading ref={heading} tabIndex={heading ? -1 : undefined} className={`${accountListTitle} wrap-anywhere`}>{title}</CustomerPageHeading>
      {showServices && <Button asChild variant="customer-secondary" size="customer">
        <StorefrontLink href={claimPageHref("account")}>Service requests</StorefrontLink>
      </Button>}
    </header>
    {children}
  </AccountPageShell>;
}

export function UnavailableRing() {
  return <MyRingsShell detail title="Ring details">
    <CustomerState appearance="story" title="Ring unavailable" description="This ring could not be opened from your account." />
  </MyRingsShell>;
}

export function MyRingsWorkspace({ physicalId, selected, demoHref }: { physicalId?: string; selected?: string; demoHref?: string }) {
  const { view, retry, keepSelection } = useMyRingsView(physicalId);
  const restoreAfterRetry = useRef(false);
  const focusHeading = useCallback((node: HTMLHeadingElement | null) => {
    if (node && restoreAfterRetry.current) {
      restoreAfterRetry.current = false;
      node.focus({ preventScroll: true });
    }
  }, []);
  const selectedId = keepSelection ? selected : undefined;
  const title = physicalId ? "Ring details" : myRingsTitle;
  if (view.state === "loading") return <CustomerRouteLoading label={title} />;
  if (view.state === "missing") return <UnavailableRing />;
  if (view.state === "detail") return <MyRingsShell detail title={view.ring.name} back={myRingsHref(view.ring.physicalId)} heading={focusHeading}>
    <RingDetail ring={view.ring} />
  </MyRingsShell>;
  if (view.state === "collection" && view.collection.rings.length) return <MyRingsTheatre collection={view.collection} heading={focusHeading} />;

  const demoAction = demoHref && <Button asChild variant="customer-secondary" size="customer">
    <a href={demoHref} referrerPolicy="no-referrer">Test demo</a>
  </Button>;
  return <MyRingsShell detail={Boolean(physicalId)} title={title} heading={focusHeading}
    showServices={!physicalId && (view.state === "collection" || (view.state === "unavailable" && view.signedIn))}>
    {view.state === "signed-out" && <CustomerAccess title="Open your rings" description="Sign in to see your verified rings and care coverage."
      href={accountSignInHref(physicalId ? physicalRingHref(physicalId) : myRingsHref(selectedId))}>
      {demoAction}
    </CustomerAccess>}
    {view.state === "unavailable" && <CustomerState appearance="story" error
      title={physicalId ? "Ring details are unavailable" : "Unable to load your rings"}
      description="We couldn’t check your rings right now. Please try again.">
      <Button variant="customer-primary" size="customer" onClick={() => { restoreAfterRetry.current = true; retry(); }}>Try again</Button>
      {demoAction}
    </CustomerState>}
    {view.state === "collection" && <CustomerState appearance="story" title="No verified rings yet"
      description="Your rings appear here after handover and ownership or gift access are verified.">
      <Button asChild variant="customer-secondary" size="customer"><StorefrontLink href="/orders">View orders</StorefrontLink></Button>
      {demoAction}
    </CustomerState>}
  </MyRingsShell>;
}
