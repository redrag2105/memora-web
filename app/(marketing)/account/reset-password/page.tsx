import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccountPasswordRecovery } from "@/components/account/account-password-recovery";
import { getAccountConfig } from "@/server/account/config";

export const metadata: Metadata = { title: "Reset password | Memora", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default function ResetPasswordPage() {
  if (!getAccountConfig()) notFound();
  return <AccountPasswordRecovery mode="reset" />;
}
