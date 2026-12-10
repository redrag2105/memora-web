import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { AccountListHeader, AccountPageShell } from "./account-page-shell";

function ReadableSkeleton({ label, children }: { label: string; children: React.ReactNode }) {
  return <div data-loading-region aria-busy="true">
    <span role="status" className="sr-only">{label}</span>
    {children}
  </div>;
}

const backAction = buttonVariants({ variant: "customer-tertiary", size: "customer" });

function LoadingBackLink({ href, children }: { href: string; children: ReactNode }) {
  return <StorefrontLink href={href} className={backAction}><ArrowLeft size={16} aria-hidden />{children}</StorefrontLink>;
}

export function MemoryCardsLoading({ detail = false, back }: { detail?: boolean; back?: ReactNode }) {
  return (
    <ReadableSkeleton label={detail ? "Loading Memory card…" : "Loading My Memories…"}>
      {detail ? <div className={cn(customerUi.panel, "space-y-4")}>
        {back}
        <h2 className="text-lg font-semibold">Card details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((item) => <div key={item} className="space-y-2">
            <Skeleton className="h-4 w-20" /><Skeleton className="h-4 w-32" />
          </div>)}
        </div>
      </div> : <>
        <h2 className="mb-3 text-lg font-semibold">Your cards</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {[1, 2].map((item) => <div key={item} className={cn(customerUi.panel, "space-y-2")}>
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-4 w-52 max-w-full" />
            <Skeleton className="mt-4 h-11 w-28" />
          </div>)}
        </div>
      </>}
    </ReadableSkeleton>
  );
}

export function MemoryRouteLoading({ detail }: { detail?: boolean }) {
  return <AccountPageShell detail={detail} loading="My Memories">
    <AccountListHeader title="My Memories" />
    <div className="mt-4"><MemoryCardsLoading detail={detail} back={<LoadingBackLink href="/account/memory">Back to cards</LoadingBackLink>} /></div>
  </AccountPageShell>;
}

export function ClaimsLoading({ detail = false, showFilter = false, back }: { detail?: boolean; showFilter?: boolean; back?: ReactNode }) {
  return <ReadableSkeleton label={detail ? "Loading claim…" : "Loading claims…"}>
    {detail ? <div className={cn(customerUi.panel, "space-y-4")}>
      {back}
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-4 w-52 max-w-full" />
      <Skeleton className="h-32 w-full" />
    </div> : <>
      {showFilter && <label className={cn(customerUi.label, "mb-6 max-w-xs")}>
        Claim status
        <select disabled className={customerUi.control}><option>All statuses</option></select>
      </label>}
      <div className="divide-y divide-customer-border/25 border-y border-customer-border/25">
        {[1, 2].map((item) => <div key={item} className="flex flex-wrap justify-between gap-2 py-4">
          <div className="grid gap-2">
            <Skeleton className="h-5 w-28" /><Skeleton className="h-4 w-40" /><Skeleton className="h-4 w-32" />
          </div>
          <Skeleton className="h-11 w-24" />
        </div>)}
      </div>
    </>}
  </ReadableSkeleton>;
}

export function ClaimsRouteLoading({ guest = false, detail = false }: { guest?: boolean; detail?: boolean }) {
  const listHref = guest ? "/account/claims?view=guest" : "/account/claims";
  return <AccountPageShell detail={detail} loading="Claims">
    <AccountListHeader title="Claims" parent={guest ? { href: "/order-status?view=guest", title: "Guest orders" } : undefined} />
    <div className="mt-4"><ClaimsLoading detail={detail} showFilter back={<LoadingBackLink href={listHref}>Back to claims</LoadingBackLink>} /></div>
  </AccountPageShell>;
}
