import type { ReactNode } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import scene from "@/components/ui/customer-scene.module.css";

export const accountListTitle = "text-[2rem] leading-[1.12] sm:text-[2.875rem]";
export const accountListHeader = "flex min-w-0 flex-col gap-4 pt-3 pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:pt-5 sm:pb-5";

export function AccountBreadcrumb({ current, parent }: { current: string; parent?: { title: string; href: string } }) {
  const root = parent ?? { title: "My Memora", href: "/profile" };
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex min-h-11 flex-wrap items-center gap-x-2.5 text-sm text-customer-muted">
        <li><StorefrontLink href={root.href} className={cn(customerUi.focus, "inline-flex min-h-11 items-center rounded-sm hover:text-customer-ink")}>
          {root.title}
        </StorefrontLink></li>
        <li aria-hidden="true">/</li>
        <li aria-current="page" className="font-medium text-customer-ink">{current}</li>
      </ol>
    </nav>
  );
}

export function AccountPageShell({ children, detail = false, loading, className, pageClassName }: {
  children: ReactNode; detail?: boolean; loading?: string; className?: string; pageClassName?: string;
}) {
  return (
    <main className={cn(customerUi.page, scene.account, "pb-14 sm:pb-16", pageClassName)} data-route-loading={loading} aria-busy={loading ? true : undefined}>
      <div className={cn(customerUi.container, detail ? "max-w-4xl" : "max-w-[1180px]", "pt-3 sm:pt-5", className)}>{children}</div>
    </main>
  );
}

export function AccountListHeader({ title, description, action, parent }: {
  title: string; description?: string; action?: ReactNode; parent?: { title: string; href: string };
}) {
  return (
    <>
      <AccountBreadcrumb current={title} parent={parent} />
      <header className={accountListHeader}>
        <CustomerPageHeading className={accountListTitle} description={description}>{title}</CustomerPageHeading>
        {action}
      </header>
    </>
  );
}
