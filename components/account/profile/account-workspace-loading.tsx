import { Skeleton } from "@/components/ui/skeleton";
import { accountDestinations } from "@/lib/ui/profile-destinations";
import { AccountWorkspaceShell, profileRow } from "./account-workspace-shell";
import { StorefrontLink } from "@/components/ui/storefront-link";

export function AccountWorkspaceLoading({ consultationEnabled = false, section = "account" }: {
  consultationEnabled?: boolean; section?: "account" | "details" | "security";
}) {
  return <AccountWorkspaceShell loading overview={section === "account"} sidebar={<>
    <div className="px-5 md:px-7 lg:px-9">
      <p className="mb-2 text-[11px] font-semibold tracking-[.19em] text-customer-muted uppercase">Your account</p>
      <h1 className="font-serif text-[2.625rem] leading-[1.12]">My Memora</h1>
      <div aria-hidden className="mt-6 flex items-center gap-3 border-b border-customer-border/35 pb-6">
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <div className="grid min-w-0 flex-1 gap-2">
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      </div>
      <nav aria-label="Your account" className="mt-3">
        <p className="flex h-12 items-center">Personal details</p>
        {accountDestinations(consultationEnabled).map(({ title, href }) =>
          <StorefrontLink className="flex h-12 items-center underline-offset-4 hover:underline" key={href} href={href}>{title}</StorefrontLink>)}
        <p className="flex h-12 items-center">Security &amp; privacy</p>
      </nav>
    </div>
  </>}>
    <div>
      <StorefrontLink href="/profile" className="mb-5 inline-flex min-h-10 items-center text-sm underline underline-offset-4 md:hidden">Back to account</StorefrontLink>
      <p className="text-xs text-customer-muted">Account</p>
      <h2 className="mt-3 font-serif text-3xl">{section === "security" ? "Security & privacy" : "Personal details"}</h2>
      <div className="mt-7 divide-y divide-customer-border/35 border-y border-customer-border/35">
        {(section === "security" ? ["Sign-in methods", "Password", "Sessions"] : ["Full name", "Email address", "Phone number"]).map((label) =>
          <div className={profileRow} key={label}><span className="text-sm text-customer-muted">{label}</span><Skeleton className="h-5 w-40 max-w-full" /></div>)}
      </div>
    </div>
  </AccountWorkspaceShell>;
}
