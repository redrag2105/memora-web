import type { Metadata } from "next";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { notFound } from "next/navigation";
import { ConsultationWorkspace } from "@/components/account/consultation-workspace";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { buttonVariants } from "@/components/ui/button";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isGuestConsultationEnabled } from "@/server/guest/config";
import chatStyles from "@/components/account/consultation-chat.module.css";
import scene from "@/components/ui/customer-scene.module.css";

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
    <main className={cn(customerUi.page, scene.chat, "pb-16")}>
      <div className={cn(customerUi.container, "max-w-4xl pt-8 sm:pt-12")}>
        <Link href="/collection" className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "mb-2 px-2" })}>Back to collections</Link>
        <CustomerPageHeading>Ring consultation</CustomerPageHeading>
        <div className={cn(chatStyles.surface, "mt-5 flex h-[clamp(25rem,72dvh,42rem)] min-w-0 flex-col overflow-hidden rounded-[1.75rem] border border-ring-accent/30 pt-2")}>
          <ConsultationWorkspace view={audience} accountEnabled={account} guestEnabled={guest} />
        </div>
      </div>
    </main>
  );
}
