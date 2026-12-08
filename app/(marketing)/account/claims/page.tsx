import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AccountClaims } from "@/components/account/account-claims";
import { CustomerMasthead, CustomerPageHeading } from "@/components/ui/customer-page";
import { getAccountConfig } from "@/server/account/config";
import { isGuestOrdersEnabled } from "@/server/guest/config";
import { claimPageNumber, claimStatus } from "@/lib/account-claims";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Claims | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const paymentReturn = z.object({
  claim: z.uuid().transform((value) => value.toLowerCase()),
  page: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(claimPageNumber),
  status: claimStatus.optional(),
});

export default async function AccountClaimsPage({ searchParams }: {
  searchParams: Promise<{ view?: string | string[]; claim?: string | string[]; page?: string | string[]; status?: string | string[] }>;
}) {
  if (!getAccountConfig()) notFound();
  const params = await searchParams;
  const { view } = params;
  const guest = view === "guest";
  if (guest && !isGuestOrdersEnabled()) notFound();
  const selected = paymentReturn.safeParse(params).data;
  return (
    <main className={cn(customerUi.page, "pb-16")}>
      <CustomerMasthead back={guest
        ? { href: "/order-status?view=guest", label: "Back to guest orders" }
        : { href: "/account", label: "Back to Account" }} />
      <div className={cn(customerUi.container, "max-w-4xl pt-8 sm:pt-12")}>
        <CustomerPageHeading>Claims</CustomerPageHeading>
        <AccountClaims key={guest ? "guest" : "account"} audience={guest ? "guest" : "account"}
          initialSelection={selected && { claimId: selected.claim, page: selected.page, status: selected.status }} />
      </div>
    </main>
  );
}
