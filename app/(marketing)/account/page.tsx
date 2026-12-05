import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MemoraAccount } from "@/components/account/memora-account";
import { getAccountConfig } from "@/server/account/config";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";

export const metadata: Metadata = { title: "Account | Memora" };
export const dynamic = "force-dynamic";

export default function AccountPage() {
  if (!getAccountConfig()) notFound();
  return <MemoraAccount consultationEnabled={isAccountConsultationEnabled()} />;
}
