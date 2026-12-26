import type { Metadata } from "next";
import { AccountListHeader, AccountPageShell } from "@/components/account/account-page-shell";
import { MyDesigns } from "@/components/account/my-designs";

export const metadata: Metadata = { title: "My Designs | Memora", robots: { index: false, follow: false } };

export default function MyDesignsPage() {
  return <AccountPageShell>
    <AccountListHeader title="My Designs" />
    <MyDesigns />
  </AccountPageShell>;
}
