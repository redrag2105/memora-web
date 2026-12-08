import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { AccountOrders } from "@/components/account/account-orders";
import { GuestOrders } from "@/components/account/guest-orders";
import { PrototypeOrderStatusPage } from "@/components/orders/prototype-order-status";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { getAccountConfig, isFingerprintPlacementCheckEnabled } from "@/server/account/config";
import { getSoundwaveStorageOrigin } from "@/server/account/soundwave";
import { isGuestOrdersEnabled } from "@/server/guest/config";

export const metadata: Metadata = { title: "Orders | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const orderIdSchema = z.uuid().transform((value) => value.toLowerCase());

export default async function OrdersPage({ searchParams }: {
  searchParams: Promise<{ order?: string | string[]; view?: string | string[] }>;
}) {
  if (!getAccountConfig()) return <PrototypeOrderStatusPage />;
  const { order, view } = await searchParams;
  const guestEnabled = isGuestOrdersEnabled();
  const guestView = guestEnabled && view === "guest";
  const orderId = orderIdSchema.safeParse(order).data;

  return (
    <main className="min-h-svh bg-ring-background px-5 pb-14 text-ring-primary sm:px-8">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 py-6">
        <Link href="/" aria-label="Memora home"><MemoraLogo /></Link>
        <Link href="/profile" className="text-sm font-semibold underline underline-offset-4">Back to Account</Link>
      </header>
      <div className="mx-auto mt-8 max-w-3xl sm:mt-12">
        <h1 className="font-serif text-4xl leading-tight sm:text-5xl">Orders</h1>
        {guestEnabled && (
          <nav aria-label="Orders access" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link href={guestView ? "/order-status" : "/order-status?view=guest"} prefetch={false}
              className="rounded-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">
              {guestView ? "View account orders" : "View guest orders"}
            </Link>
            {guestView && <Link href="/account/claims?view=guest" prefetch={false}
              className="rounded-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">View guest claims</Link>}
          </nav>
        )}
        {guestView ? <GuestOrders key={`guest-${orderId ?? "list"}`} initialOrderId={orderId} /> : (
          <AccountOrders key={`account-${orderId ?? "list"}`} initialOrderId={orderId} guestOrdersEnabled={guestEnabled}
            soundwaveEnabled={Boolean(getSoundwaveStorageOrigin())} placementCheckEnabled={isFingerprintPlacementCheckEnabled()} />
        )}
      </div>
    </main>
  );
}
