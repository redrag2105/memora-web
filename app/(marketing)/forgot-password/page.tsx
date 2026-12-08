import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccountPasswordRecovery } from "@/components/account/account-password-recovery";
import { getAccountConfig } from "@/server/account/config";
import { accountDestination } from "@/lib/account-destination";

export const metadata: Metadata = { title: "Forgot password | Memora", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  if (!getAccountConfig()) notFound();
  return <AccountPasswordRecovery mode="forgot" destination={accountDestination((await searchParams).next)} />;
}
