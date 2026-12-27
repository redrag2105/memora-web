import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { AccountPageShell } from "../account-page-shell";
import { GuestOrderVerificationLoading } from "./guest-order-verification";
import { OrderDetailSkeleton } from "./order-detail-layout";
import stage from "./orders-theatre.module.css";
import folio from "./order-folio.module.css";

export const ringFolioTabs = [["design", "Current design"], ["personalization", "Personalization"], ["history", "Version history"]] as const;

export function RingFolioLoading({ back }: { back?: ReactNode }) {
  return <div className={folio.frame} data-loading-region aria-busy="true">
    <div className={folio.toolbar}>{back}</div>
    <div className={folio.ringStage}>
      <div className={folio.stageCopy}>
        <p className={folio.ringReference}>Your design</p>
        <Skeleton tone="inverse" className="h-10 w-3/4 max-w-xl sm:h-14" />
        <Skeleton tone="inverse" className="h-4 w-40 max-w-full" />
      </div>
      <div className={folio.ringArt}><Skeleton className={folio.artSkeleton} /></div>
    </div>
    <div className={folio.ringWorkspace}><RingFolioWorkspaceLoading /></div>
  </div>;
}

export function RingFolioWorkspaceLoading({ personalized = true }: { personalized?: boolean } = {}) {
  return <div data-loading-region role="status">
    <span className="sr-only">Loading ring design and versions…</span>
    <div className={folio.tabs} aria-hidden>
      {ringFolioTabs.filter(([key]) => personalized || key !== "personalization").map(([key, title]) => (
        <span key={key} className="grid min-h-11 place-items-center px-1 text-center text-xs font-semibold sm:text-sm">{title}</span>
      ))}
    </div>
    <div className={folio.sheet} aria-hidden>
      <p className={folio.sheetTitle}>Ring specification</p>
      <div className={folio.specs}>
        {["Material", "Ring size", "Personalization"].map((field) => <div key={field} className="grid gap-2 text-sm">
          <span>{field}</span><Skeleton className="h-4 w-32 max-w-full" />
        </div>)}
      </div>
    </div>
  </div>;
}

export function OrderGalleryLoading({ guest = false, trackGuest = false }: { guest?: boolean; trackGuest?: boolean } = {}) {
  return <section className={stage.world} aria-busy="true" data-loading-region>
    <div className={stage.top}><h1>{guest ? 'Guest orders' : 'My orders'}</h1>{trackGuest && <StorefrontLink className={stage.guest} href="/orders?view=guest">Track a guest order</StorefrontLink>}</div>
    <div className={stage.copy}><Skeleton tone="inverse" className="h-5 w-1/2" /><Skeleton tone="inverse" className="mt-6 h-28 w-full" /></div>
    <div className={stage.deck}><Skeleton tone="inverse" className="h-20 w-full" /></div>
    <span role="status" className="sr-only">Loading orders…</span>
  </section>;
}

export function OrdersRouteLoading({ guest = false, orderId, ringOrderId }: { guest?: boolean; orderId?: string; ringOrderId?: string } = {}) {
  if (ringOrderId && !guest) return <AccountPageShell loading="Ring design" className="max-w-[1160px]">
    <RingFolioLoading back={<Button asChild variant="customer-tertiary" size="customer">
      <StorefrontLink href={`/orders?order=${encodeURIComponent(ringOrderId)}`}><ArrowLeft aria-hidden size={16} /> Back to order</StorefrontLink>
    </Button>} />
  </AccountPageShell>;
  if (orderId) return <AccountPageShell loading="Order details" className="max-w-[1160px]">
    <OrderDetailSkeleton back={<Button asChild variant="customer-tertiary" size="customer">
      <StorefrontLink href={guest ? "/orders?view=guest" : "/orders"}><ArrowLeft aria-hidden size={16} /> Back to orders</StorefrontLink>
    </Button>} />
  </AccountPageShell>;
  if (guest) return <AccountPageShell loading="Guest orders">
    <GuestOrderVerificationLoading />
  </AccountPageShell>;
  return <AccountPageShell loading="Orders" className="pt-0! max-w-none! px-0!">
    <OrderGalleryLoading />
  </AccountPageShell>;
}
