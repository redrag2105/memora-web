import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AccountClaims } from "@/components/account/account-claims";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { getAccountConfig } from "@/server/account/config";
import { isGuestOrdersEnabled } from "@/server/guest/config";
import { claimPageNumber, claimStatus } from "@/lib/account-claims";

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
    <main className="min-h-svh bg-ring-background px-5 pb-14 text-ring-primary sm:px-8">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 py-6">
        <Link href="/" aria-label="Memora home"><MemoraLogo /></Link>
        <Link href={guest ? "/order-status?view=guest" : "/account"} className="text-sm font-semibold underline underline-offset-4">
          {guest ? "Back to guest orders" : "Back to Account"}
        </Link>
      </header>
      <div className="mx-auto mt-8 max-w-3xl sm:mt-12">
        <h1 className="font-serif text-4xl leading-tight sm:text-5xl">Claims</h1>
        <AccountClaims key={guest ? "guest" : "account"} audience={guest ? "guest" : "account"}
          initialSelection={selected && { claimId: selected.claim, page: selected.page, status: selected.status }} />
      </div>
    </main>
  );
}
