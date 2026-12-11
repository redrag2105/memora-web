import type { Metadata } from "next";
import { DataRightsWorkspace } from "@/components/account/data-rights-request";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { customerUi } from "@/lib/ui/memora-tw";
import { getAccountConfig } from "@/server/account/config";
import { isGuestOrdersEnabled } from "@/server/guest/config";

export const metadata: Metadata = { title: "Privacy requests | Memora" };

export default async function PrivacyRequestPage() {
  const config = getAccountConfig();
  return <main className={customerUi.page}>
    <section aria-labelledby="privacy-request-title" className="mx-auto grid max-w-2xl gap-5 px-6 pb-20 pt-8 sm:pt-12">
      <CustomerPageHeading id="privacy-request-title"
        description="Ask Memora for a copy of your personal data, request deletion or revoke access you shared.">Privacy requests</CustomerPageHeading>
      <DataRightsWorkspace accountEnabled={Boolean(config)} guestEnabled={Boolean(config) && isGuestOrdersEnabled()} />
    </section>
  </main>;
}
