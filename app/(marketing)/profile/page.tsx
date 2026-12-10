import type { Metadata } from "next";
import { AccountUnavailable } from "@/components/account/account-unavailable";
import { MemoraAccount } from "@/components/account/memora-account";
import { accountDestination } from "@/lib/account-destination";
import { profileSection } from "@/lib/account-profile-edit";
import { getAccountConfig } from "@/server/account/config";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";

export const metadata: Metadata = { title: "My Memora" };
export const dynamic = "force-dynamic";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; section?: string | string[] }> }) {
  const account = getAccountConfig();
  const params = await searchParams;
  return account
    ? <MemoraAccount consultationEnabled={isAccountConsultationEnabled()} googleAvailable={Boolean(account.origin)}
      destination={accountDestination(params.next)} initialView={profileSection(params.section)} />
    : <AccountUnavailable title="My Memora" />;
}
