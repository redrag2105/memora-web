import type { ReactNode, Ref } from "react";
import { ChevronRight, ClipboardList, Diamond, Gem, MessageCircle, Package, PencilLine, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import folio from "@/components/ui/folio-controls.module.css";
import { myRingsTitle } from "@/lib/my-rings-location";
import { customerUi } from "@/lib/ui/memora-tw";
import type { accountDestinations } from "@/lib/ui/profile-destinations";
import { cn } from "@/lib/utils";
import styles from "./account-workspace.module.css";

const profileHeadingClass = "text-[clamp(2.375rem,4vw,3.125rem)] leading-[1.12] font-semibold";
export const profileBack = "mb-3 -ml-2 min-h-11 px-2 md:hidden";
export const profileGroupSpacing = "mt-7";
export const profileDetailActions = "mt-5 flex flex-wrap items-center justify-end gap-3";
export const profilePanel = "min-w-0 rounded-xl border border-customer-border bg-(--profile-warm-white)";
export const profilePanelInset = "px-4 @min-[26rem]/profile:px-6";
export const profileRow = "grid min-h-[4.5rem] min-w-0 content-center gap-1 py-2.5 @min-[26rem]/profile:grid-cols-[minmax(7rem,0.85fr)_minmax(0,1.65fr)] @min-[26rem]/profile:items-center @min-[26rem]/profile:gap-5";
export const profileLabel = "text-sm leading-6 font-semibold text-customer-muted";
export const profileValue = "min-w-0 text-base leading-6 font-semibold wrap-anywhere text-customer-ink";
export const profileRules = "divide-y divide-customer-border/75";
export const profileActionLayout = cn(profilePanelInset, "flex min-h-20 w-full min-w-0 items-center gap-3 py-4");
export const profileActionRow = cn(profileActionLayout, "group cursor-pointer text-left text-customer-ink transition-colors duration-150 hover:bg-ring-accent/8 active:bg-ring-accent/14 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-customer-ink focus-visible:outline-solid disabled:cursor-default disabled:opacity-55 motion-reduce:transition-none");

export function ProfileSectionHeading({ security, heading }: { security: boolean; heading?: Ref<HTMLHeadingElement> }) {
  return <CustomerPageHeading ref={heading} tabIndex={heading ? -1 : undefined} className={profileHeadingClass}
    descriptionClassName="text-[0.9375rem] leading-relaxed font-medium"
    description={security ? "Manage how you access and protect your account." : "Manage your contact information."}>
    {security ? "Security & privacy" : "Personal details"}
  </CustomerPageHeading>;
}

export function ProfileActionLabel({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return <>
    <Icon aria-hidden className="size-5 shrink-0 text-customer-muted" strokeWidth={1.65} />
    <span className="min-w-0 flex-1 wrap-anywhere">
      <span className="block text-base leading-snug font-semibold">{title}</span>
      <span className="mt-1 block text-sm leading-snug font-medium text-customer-muted">{description}</span>
    </span>
    <ChevronRight aria-hidden className="size-4 shrink-0 text-customer-muted transition-transform duration-150 motion-safe:group-hover:translate-x-0.5 motion-reduce:transition-none" />
  </>;
}

export const profileSidebarInset = "px-5 sm:px-6 lg:px-7";
export const profileMonogram = "grid size-[3.375rem] shrink-0 place-items-center rounded-full";
export const profileNavigationRow = cn(profileSidebarInset, "group relative flex min-h-[3.25rem] w-full min-w-0 items-center justify-between gap-2 py-2.5 text-left text-[0.9375rem] leading-snug font-semibold text-customer-secondary transition-colors duration-150 hover:bg-ring-accent/10 hover:text-customer-ink active:bg-ring-accent/15 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-customer-ink focus-visible:outline-solid disabled:cursor-default md:ps-9 motion-reduce:transition-none");

type ProfileNavLabel = ReturnType<typeof accountDestinations>[number]["title"] | "Personal details" | "Security & privacy";
const profileNavIcons = {
  "Personal details": UserRound,
  "Orders": Package,
  "My Designs": PencilLine,
  [myRingsTitle]: Diamond,
  "My Memories": Gem,
  "Claims": ClipboardList,
  "Consultation": MessageCircle,
  "Security & privacy": ShieldCheck,
} satisfies Record<ProfileNavLabel, LucideIcon>;

export function ProfileSidebarIdentity({ children, heading }: { children: ReactNode; heading?: Ref<HTMLHeadingElement> }) {
  const titleClass = "font-serif text-[2.625rem] leading-[1.12] font-semibold tracking-[-0.025em]";
  return <div className={profileSidebarInset}>
    <h1 ref={heading} tabIndex={heading ? -1 : undefined} className={cn(titleClass, "md:hidden")}>My Memora</h1>
    <p className={cn(titleClass, "hidden md:block")}>My Memora</p>
    <div className="mt-6 flex min-w-0 items-center gap-3 border-b border-customer-border/75 pb-6" data-account-identity="">
      {children}
    </div>
  </div>;
}

export function ProfileNavigationLabel({ title, active, desktopArrow }: {
  title: ProfileNavLabel; active?: boolean; desktopArrow?: boolean;
}) {
  const Icon = profileNavIcons[title];
  return <>
    <span className="flex min-w-0 items-center gap-3 md:pe-2">
      <Icon aria-hidden className="size-[1.1875rem] shrink-0" strokeWidth={1.65} />
      <span className={cn("min-w-0 wrap-anywhere transition-transform duration-200 motion-reduce:transition-none", active && "md:motion-safe:translate-x-2")}>{title}</span>
    </span>
    <ChevronRight aria-hidden className={cn("size-4 shrink-0 transition-transform duration-150 motion-safe:group-hover:translate-x-0.5",
      !desktopArrow && "md:hidden")} />
  </>;
}

export function AccountWorkspaceShell({ sidebar, children, overview = true, loading = false }: {
  sidebar: ReactNode; children: ReactNode; overview?: boolean; loading?: boolean;
}) {
  return <main className={cn(customerUi.page, folio.controls, styles.workspace)} data-account-workspace="" aria-busy={loading || undefined}
    data-route-loading={loading ? "My Memora" : undefined}>
    {loading && <span className="sr-only" role="status">Loading your account…</span>}
    <div className="mx-auto grid w-full max-w-[75rem] md:grid-cols-[clamp(13.5rem,27vw,21.25rem)_minmax(0,1fr)]">
      <aside className={cn(styles.sidebar, "min-w-0 py-9 md:border-r md:border-customer-border/75 md:pt-12 md:pb-14",
        !overview && "hidden md:block")}>
        {sidebar}
      </aside>
      <div className={cn("min-w-0 px-5 pt-7 pb-14 sm:px-6 md:pt-12 lg:px-10 xl:px-16", overview && "hidden md:block")}>
        <div className="@container/profile max-w-[41rem]">{children}</div>
      </div>
    </div>
  </main>;
}
