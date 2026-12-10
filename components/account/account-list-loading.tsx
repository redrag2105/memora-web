import { Skeleton } from "@/components/ui/skeleton";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { AccountListHeader, AccountPageShell } from "./account-page-shell";

function ReadableSkeleton({ label, children }: { label: string; children: React.ReactNode }) {
  return <div role="status">
    <span className="sr-only">{label}</span>
    <div aria-hidden>{children}</div>
  </div>;
}

export function MemoryCardsLoading({ detail = false }: { detail?: boolean }) {
  return (
    <ReadableSkeleton label={detail ? "Loading Memory card…" : "Loading My Memories…"}>
      {detail ? <div className={cn(customerUi.panel, "space-y-4")}>
        <Skeleton className="h-11 w-32" />
        <Skeleton className="h-6 w-36" />
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((item) => <div key={item} className="space-y-2">
            <Skeleton className="h-4 w-20" /><Skeleton className="h-4 w-32" />
          </div>)}
        </div>
      </div> : <>
        <Skeleton className="mb-3 h-7 w-24" />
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
    <div className="mt-4"><MemoryCardsLoading detail={detail} /></div>
  </AccountPageShell>;
}

export function ClaimsLoading({ detail = false, showFilter = false }: { detail?: boolean; showFilter?: boolean }) {
  return <ReadableSkeleton label={detail ? "Loading claim…" : "Loading claims…"}>
    {detail ? <div className={cn(customerUi.panel, "space-y-4")}>
      <Skeleton className="h-10 w-32" />
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-4 w-52 max-w-full" />
      <Skeleton className="h-32 w-full" />
    </div> : <>
      {showFilter && <Skeleton className="mb-6 h-11 w-64 max-w-full" />}
      <Skeleton className="mb-3 h-7 w-28" />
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
  return <AccountPageShell detail={detail} loading="Claims">
    <AccountListHeader title="Claims" parent={guest ? { href: "/order-status?view=guest", title: "Guest orders" } : undefined} />
    <div className="mt-4"><ClaimsLoading detail={detail} showFilter /></div>
  </AccountPageShell>;
}
