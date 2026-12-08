import type { Metadata } from "next";
import Link from "next/link";
import { readOrderStatusSelection } from "@/lib/account-orders";
import { AccountOrders } from "@/components/account/account-orders";
import { GuestOrders } from "@/components/account/guest-orders";
import { AccountUnavailable } from "@/components/account/account-unavailable";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { buttonVariants } from "@/components/ui/button";
import { getAccountConfig } from "@/server/account/config";
import { getSoundwaveStorageOrigin } from "@/server/account/soundwave";
import { isGuestOrdersEnabled } from "@/server/guest/config";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function OrdersPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!getAccountConfig()) return <AccountUnavailable title="Orders" />;
  const params = await searchParams;
  const guestEnabled = isGuestOrdersEnabled();
  const guestView = guestEnabled && params.view === "guest";
  const selection = readOrderStatusSelection(params);

  return (
    <main className={cn(customerUi.page, "pb-16")}>
      <div className={cn(customerUi.container, "max-w-4xl pt-8 sm:pt-12")}>
        <CustomerPageHeading>Orders</CustomerPageHeading>
        {guestEnabled && (
          <nav aria-label="Orders access" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link href={guestView ? "/order-status" : "/order-status?view=guest"} prefetch={false}
              className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" })}>
              {guestView ? "View account orders" : "View guest orders"}
            </Link>
            {guestView && <Link href="/account/claims?view=guest" prefetch={false}
              className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "px-2" })}>View guest claims</Link>}
          </nav>
        )}
        {guestView ? <GuestOrders key={`guest-${selection.orderId ?? "list"}`} initialOrderId={selection.orderId} /> : (
          <AccountOrders key={JSON.stringify(selection)} initialSelection={selection} guestOrdersEnabled={guestEnabled}
            soundwaveEnabled={Boolean(getSoundwaveStorageOrigin())} />
        )}
      </div>
    </main>
  );
}
