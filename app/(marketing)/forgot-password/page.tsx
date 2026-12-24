import type { Metadata } from "next";
import { AccountPasswordRecovery } from "@/components/account/account-password-recovery";
import { getAccountConfig } from "@/server/account/config";
import { accountDestination, accountEntry } from "@/lib/account-destination";

export const metadata: Metadata = { title: "Forgot password | Memora", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; from?: string | string[] }> }) {
  const { next, from } = await searchParams;
  return <AccountPasswordRecovery mode="forgot" available={Boolean(getAccountConfig())} destination={accountDestination(next)} entry={accountEntry(from)} />;
}
