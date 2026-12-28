import { AccountListHeader, AccountPageShell } from "./account-page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import styles from "./my-designs.module.css";

export const myDesignsWidth = "max-w-[94.75rem] lg:px-10 xl:px-12";

export function MyDesignsHeader() {
  return <div className={styles.header}><AccountListHeader title="My Designs" description="Find the designs you’ve started or saved on this device."
    action={<Button asChild variant="customer-primary" size="customer" className="w-fit shrink-0">
      <StorefrontLink href="/design">Start a design</StorefrontLink>
    </Button>} /></div>;
}

export function MyDesignsSkeleton() {
  return <div role="status" aria-busy="true">
    <span className="sr-only">Loading your designs…</span>
    <div className={styles.toolbar} aria-hidden>
      <div className="flex h-12 items-center gap-5">
        {[1, 2, 3].map((row) => <Skeleton key={row} className="h-3 w-20 max-w-[26%]" />)}
      </div>
      <div className={styles.tools}><Skeleton className="h-11 w-60 max-w-full" /><Skeleton className="h-11 w-20 shrink-0" /></div>
    </div>
    {[1, 2, 3].map((row) => <div key={row} className="flex items-center gap-4 border-b border-customer-border py-4 sm:gap-6">
      <Skeleton className="aspect-square w-18 shrink-0 sm:w-24" />
      <div className="grid min-w-0 flex-1 gap-3"><Skeleton className="h-6 w-full max-w-56" /><Skeleton className="h-3 w-32 max-w-full" /></div>
      <Skeleton className="hidden h-9 w-36 sm:block" />
    </div>)}
  </div>;
}

export function MyDesignsLoading() {
  return <AccountPageShell loading="My Designs" className={myDesignsWidth}>
    <MyDesignsHeader />
    <MyDesignsSkeleton />
  </AccountPageShell>;
}
