import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConsultationWorkspace } from "@/components/account/consultation-workspace";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { buttonVariants } from "@/components/ui/button";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isGuestConsultationEnabled } from "@/server/guest/config";

export const metadata: Metadata = { title: "Ring consultation | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ view?: string | string[] }>;

export default async function ConsultationPage({ searchParams }: { searchParams: SearchParams }) {
  const account = isAccountConsultationEnabled();
  const guest = isGuestConsultationEnabled();
  if (!account && !guest) notFound();

  const { view } = await searchParams;
  if ((view === "account" && !account) || (view === "guest" && !guest)) notFound();

  const audience = view === "account" || view === "guest" ? view : undefined;

  return (
    <main className={cn(customerUi.page, "pb-16")}>
      <div className={cn(customerUi.container, "max-w-4xl pt-8 sm:pt-12")}>
        <Link href="/collection" className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "mb-2 px-2" })}>Back to collections</Link>
        <CustomerPageHeading>Ring consultation</CustomerPageHeading>
        <ConsultationWorkspace key={audience ?? "automatic"} view={audience} accountEnabled={account} guestEnabled={guest} />
      </div>
    </main>
  );
}
