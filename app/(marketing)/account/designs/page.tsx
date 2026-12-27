import type { Metadata } from "next";
import { AccountPageShell } from "@/components/account/account-page-shell";
import { MyDesigns } from "@/components/account/my-designs";
import { MyDesignsHeader, myDesignsWidth } from "@/components/account/my-designs-loading";

export const metadata: Metadata = { title: "My Designs | Memora", robots: { index: false, follow: false } };

export default function MyDesignsPage() {
  return <AccountPageShell className={myDesignsWidth}>
    <MyDesignsHeader />
    <MyDesigns />
  </AccountPageShell>;
}
