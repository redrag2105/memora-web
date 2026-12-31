import { AccountBreadcrumb, AccountPageShell } from "./account-page-shell";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import styles from "./my-designs.module.css";
import commerce from "@/components/ui/luminous-commerce.module.css";

export const myDesignsWidth = `${commerce.container} ${styles.container}`;

export function MyDesignsHeader() {
  return (
    <div className={styles.header}>
      <div className={commerce.crumb}>
        <AccountBreadcrumb current="My Designs" />
      </div>
      <header>
        <CustomerPageHeading className={commerce.title}>
          My Designs
        </CustomerPageHeading>
        <Button
          asChild
          variant="customer-primary"
          size="customer"
          className={styles.start}
        >
          <StorefrontLink href="/design">
            Start a design <Plus aria-hidden />
          </StorefrontLink>
        </Button>
      </header>
    </div>
  );
}

export function MyDesignsSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading your designs…</span>
      <Skeleton className="h-[75svh] rounded-3xl" />
    </div>
  );
}

export function MyDesignsLoading() {
  return (
    <AccountPageShell
      loading="My Designs"
      className={myDesignsWidth}
      pageClassName={commerce.page}
    >
      <MyDesignsHeader />
      <MyDesignsSkeleton />
    </AccountPageShell>
  );
}
