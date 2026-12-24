import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { accountDestinations } from "@/lib/ui/profile-destinations";
import { AccountWorkspaceShell, ProfileNavigationLabel, ProfileSectionHeading, ProfileSidebarIdentity, profileActionLayout, profileBack,
  profileDetailActions, profileGroupSpacing, profileLabel, profileMonogram, profileNavigationRow,
  profilePanel, profilePanelInset, profileRow, profileRules, profileSidebarInset } from "./account-workspace-shell";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { cn } from "@/lib/utils";

export function AccountWorkspaceLoading({ consultationEnabled = false, section = "account" }: {
  consultationEnabled?: boolean; section?: "account" | "details" | "security";
}) {
  const security = section === "security";
  return <AccountWorkspaceShell loading overview={section === "account"} sidebar={<>
    <ProfileSidebarIdentity>
      <Skeleton className={profileMonogram} />
      <div aria-hidden className="grid min-w-0 flex-1 gap-2">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-3 w-4/5" />
      </div>
    </ProfileSidebarIdentity>
    <div aria-hidden className="mt-3">
      <p className={profileNavigationRow}><ProfileNavigationLabel title="Personal details" /></p>
      {accountDestinations(consultationEnabled).map(({ title, href }) => <p className={profileNavigationRow} key={href}>
        <ProfileNavigationLabel title={title} desktopArrow />
      </p>)}
      <p className={profileNavigationRow}><ProfileNavigationLabel title="Security & privacy" /></p>
    </div>
    <div className={cn(profileSidebarInset, "mt-4")}>
      <div className="border-t border-customer-border/75 pt-3">
        <Skeleton className="h-11 w-24 rounded-[var(--folio-control-radius)]" />
      </div>
    </div>
  </>}>
    <div>
      <Button asChild variant="customer-tertiary" size="customer" className={profileBack}>
        <StorefrontLink href="/profile"><ArrowLeft aria-hidden /> Back to account</StorefrontLink>
      </Button>
      <ProfileSectionHeading security={security} />
      <div className={cn(profilePanel, profileRules, profileGroupSpacing, !security && profilePanelInset)} aria-hidden>
        {security ? [0, 1, 2].map((row) => <div className={profileActionLayout} key={row}>
          <Skeleton className="size-5 shrink-0" />
          <div className="grid min-w-0 flex-1 gap-2"><Skeleton className="h-4 w-36 max-w-full" /><Skeleton className="h-3 w-56 max-w-full" /></div>
          <Skeleton className="size-4 shrink-0" />
        </div>) : ["Full name", "Email address", "Phone number"].map((label) =>
          <div className={profileRow} key={label}><span className={profileLabel}>{label}</span><Skeleton className="h-5 w-40 max-w-full" /></div>)}
      </div>
      {!security && <div className={profileDetailActions}><Skeleton className="h-[var(--folio-control-height)] w-28 rounded-[var(--folio-control-radius)]" /></div>}
    </div>
  </AccountWorkspaceShell>;
}
