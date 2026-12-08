import type { Metadata } from "next";
import { AccountUnavailable } from "@/components/account/account-unavailable";
import { MemoraAccount } from "@/components/account/memora-account";
import { accountDestination } from "@/lib/account-destination";
import { getAccountConfig } from "@/server/account/config";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";

export const metadata: Metadata = { title: "My Memora" };
export const dynamic = "force-dynamic";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const account = getAccountConfig();
  return account
    ? <MemoraAccount consultationEnabled={isAccountConsultationEnabled()} googleAvailable={Boolean(account.origin)}
      destination={accountDestination((await searchParams).next)} />
    : <AccountUnavailable title="My Memora" />;
}
