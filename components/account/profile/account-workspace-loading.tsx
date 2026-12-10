import { Skeleton } from "@/components/ui/skeleton";
import { accountDestinations } from "@/lib/ui/profile-destinations";
import { AccountWorkspaceShell, profileRow } from "./account-workspace-shell";

export function AccountWorkspaceLoading({ consultationEnabled = false, section = "account" }: {
  consultationEnabled?: boolean; section?: "account" | "details" | "security";
}) {
  const navCount = accountDestinations(consultationEnabled).length + 2;
  return <AccountWorkspaceShell loading overview={section === "account"} sidebar={<>
    <div aria-hidden className="px-5 md:px-7 lg:px-9">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-10 max-w-full w-40" />
      <div className="mt-6 flex items-center gap-3 border-b border-customer-border/35 pb-6">
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <div className="grid min-w-0 flex-1 gap-2">
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      </div>
      <div className="mt-3">
        {Array.from({ length: navCount }, (_, index) => <div key={index} className="flex h-12 items-center">
          <Skeleton className="h-4 w-32 max-w-full" />
        </div>)}
      </div>
      <div className="mt-3 border-t border-customer-border/35 pt-6"><Skeleton className="h-4 w-16" /></div>
    </div>
  </>}>
    <div aria-hidden>
      <div className="mb-5 md:hidden"><Skeleton className="h-10 w-32" /></div>
      <Skeleton className="h-3 w-36 max-w-full" />
      <Skeleton className="mt-5 h-11 w-56 max-w-full" />
      <Skeleton className="mt-3 h-4 w-64 max-w-full" />
      <div className="mt-7 divide-y divide-customer-border/35 border-y border-customer-border/35">
        {[0, 1, 2].map((i) => <div className={profileRow} key={i}>
          <Skeleton className="h-4 w-24" /><Skeleton className="h-5 w-40 max-w-full" />
        </div>)}
      </div>
      <div className="mt-5 flex justify-end"><Skeleton className="h-11 w-32 rounded-(--radius-action)" /></div>
      <Skeleton className="mt-9 h-16 w-full" />
    </div>
  </AccountWorkspaceShell>;
}
