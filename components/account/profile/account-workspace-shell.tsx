import type { ReactNode } from "react";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export const profileHeadingClass = "text-[clamp(2.125rem,4vw,3rem)] leading-[1.12] outline-none";
export const profileRow = "grid min-h-[5.5rem] min-w-0 items-start gap-1 py-4 sm:min-h-16 sm:grid-cols-[minmax(7rem,0.85fr)_minmax(0,1.65fr)] sm:gap-5 sm:py-5";
export const profileLabel = "text-sm leading-6 text-customer-muted";
export const profileActionRow = "group flex min-h-16 w-full min-w-0 cursor-pointer items-center justify-between gap-4 py-4 text-left text-customer-ink outline-none transition-colors duration-150 hover:bg-ring-accent/8 active:bg-ring-accent/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-customer-ink disabled:cursor-default disabled:opacity-55";
export const profileActionArrow = "size-4 shrink-0 text-customer-muted transition-transform duration-150 motion-safe:group-hover:translate-x-[3px]";

export function AccountWorkspaceShell({ sidebar, children, overview = true, loading = false }: {
  sidebar: ReactNode; children: ReactNode; overview?: boolean; loading?: boolean;
}) {
  return <main className={customerUi.page} data-account-workspace="" aria-busy={loading || undefined}
    data-route-loading={loading ? "My Memora" : undefined}>
    {loading && <span className="sr-only" role="status">Loading your account…</span>}
    <div className="mx-auto grid w-full max-w-[75rem] md:grid-cols-[clamp(13.5rem,28.3vw,21.25rem)_minmax(0,1fr)]">
      <aside className={cn("min-w-0 bg-linear-to-b from-customer-elevated to-ring-background-warm py-9 md:border-r md:border-customer-border/35 md:pt-12 md:pb-14",
        !overview && "hidden md:block")}>
        {sidebar}
      </aside>
      <div className={cn("min-w-0 px-5 pt-7 pb-14 sm:px-8 md:px-8 md:pt-12 lg:px-12 xl:px-16", overview && "hidden md:block")}>
        <div className="max-w-[41rem]">{children}</div>
      </div>
    </div>
  </main>;
}
