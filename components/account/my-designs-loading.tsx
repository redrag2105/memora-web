import { AccountListHeader, AccountPageShell } from "./account-page-shell";
import { Skeleton } from "@/components/ui/skeleton";

export function MyDesignsSkeleton() {
  return <div className="grid gap-4 py-6" role="status">
    <span className="sr-only">Loading your designs…</span>
    <Skeleton className="h-5 w-52" />
    <Skeleton className="h-24 w-full" />
    <Skeleton className="h-24 w-full" />
  </div>;
}

export function MyDesignsLoading() {
  return <AccountPageShell loading="My Designs">
    <AccountListHeader title="My Designs" />
    <MyDesignsSkeleton />
  </AccountPageShell>;
}
