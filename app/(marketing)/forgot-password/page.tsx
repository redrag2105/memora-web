import type { Metadata } from "next";
import { AccountUnavailable } from "@/components/account/account-unavailable";
import { AccountPasswordRecovery } from "@/components/account/account-password-recovery";
import { getAccountConfig } from "@/server/account/config";
import { accountDestination } from "@/lib/account-destination";

export const metadata: Metadata = { title: "Forgot password | Memora", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  if (!getAccountConfig()) return <AccountUnavailable title="Password recovery unavailable" />;
  return <AccountPasswordRecovery mode="forgot" destination={accountDestination((await searchParams).next)} />;
}
