import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { AccountBreadcrumb, AccountListHeader, AccountPageShell } from "./account-page-shell";
import memoryEditor from "./memory-editor.module.css";
import memoryGallery from "./memory-showcase.module.css";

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

export function MemoryCardsLoading({ detail = false, showcase = false, back }: { detail?: boolean; showcase?: boolean; back?: ReactNode }) {
  return (
    <ReadableSkeleton label={detail ? "Loading Memory card…" : "Loading My Memories…"}>
      {detail && showcase ? <div className={memoryGallery.showcase}>
        <div className={memoryGallery.toolbar}>{back}</div>
        <div className={memoryGallery.gallery}>
          <div className={cn(memoryGallery.paper, "aspect-3/4")}><Skeleton tone="inverse" className="block size-full rounded-none" /></div>
        </div>
      </div> : detail ? <div className={memoryEditor.section}>
        <div className="mb-4">{back}</div>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div className="grid gap-2"><Skeleton className="h-12 w-64 max-w-[70vw] rounded-md" /><Skeleton className="h-4 w-52 max-w-[66vw]" /></div>
          <Skeleton className="h-11 w-36 rounded-md" />
        </div>
        <div className={memoryEditor.workspace}>
          <div className={memoryEditor.stage}>
            <Skeleton tone="inverse" className="h-7 w-26 justify-self-start rounded-full" />
            <Skeleton tone="inverse" className={cn(memoryEditor.art, "aspect-[3/4]")} />
            <Skeleton tone="inverse" className="h-6 w-28" />
          </div>
          <div className="grid min-h-60 content-center gap-3 p-5 sm:p-8">
            <Skeleton className="h-9 w-48 max-w-full" /><Skeleton className="h-4 w-full max-w-64" /><Skeleton className="mt-2 h-11 w-32 rounded-md" />
          </div>
        </div>
      </div> :
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => <div key={item} className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-4 rounded-xl border border-customer-border/45 bg-customer-surface p-3">
            <Skeleton className="aspect-3/4 w-full rounded-sm" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-36 max-w-full" />
              <Skeleton className="h-4 w-20 max-w-full" />
              <Skeleton className="h-4 w-24 max-w-full" />
            </div>
          </div>)}
        </div>}
    </ReadableSkeleton>
  );
}

export function MemoryRouteLoading({ detail, showcase }: { detail?: boolean; showcase?: boolean }) {
  return <AccountPageShell loading="My Memories">
    {detail ? <AccountBreadcrumb current="My Memories" /> : <AccountListHeader title="My Memories" />}
    <div className="mt-4"><MemoryCardsLoading detail={detail} showcase={showcase} back={<LoadingBackLink href="/account/memory">My Memories</LoadingBackLink>} /></div>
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
