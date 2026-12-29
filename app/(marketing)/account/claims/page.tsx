import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AccountClaims } from "@/components/account/account-claims";
import { AccountListHeader, AccountPageShell } from "@/components/account/account-page-shell";
import { getAccountConfig } from "@/server/account/config";
import { isGuestOrdersEnabled } from "@/server/guest/config";
import { claimPageNumber, claimStatus } from "@/lib/account-claims";

export const metadata: Metadata = { title: "Claims | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const paymentReturn = z.object({
  claim: z.uuid().transform((value) => value.toLowerCase()).optional(),
  page: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(claimPageNumber).optional(),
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
    <AccountPageShell detail={Boolean(selected?.claim)}>
      <AccountListHeader title="Claims" parent={guest ? { href: "/orders?view=guest", title: "Guest orders" } : undefined} />
      <AccountClaims key={guest ? "guest" : "account"} audience={guest ? "guest" : "account"} guestEnabled={isGuestOrdersEnabled()}
        initialSelection={selected && { claimId: selected.claim, page: selected.page ?? 1, status: selected.status }} />
    </AccountPageShell>
  );
}
