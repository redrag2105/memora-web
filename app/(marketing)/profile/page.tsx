import type { Metadata } from "next";
import { GuestProfile } from "@/components/account/guest-profile";
import { MemoraAccount } from "@/components/account/memora-account";
import { getAccountConfig } from "@/server/account/config";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";

export const metadata: Metadata = { title: "My Memora" };
export const dynamic = "force-dynamic";

export default function ProfilePage() {
  return getAccountConfig()
    ? <MemoraAccount consultationEnabled={isAccountConsultationEnabled()} />
    : <GuestProfile />;
}
