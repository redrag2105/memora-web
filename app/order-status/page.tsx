import type { Metadata } from "next";
import { AccountUnavailable } from "@/components/account/account-unavailable";
import { OrdersWorkspace } from "@/components/account/orders/orders-workspace";
import { getAccountConfig } from "@/server/account/config";
import { getSoundwaveStorageOrigin } from "@/server/account/soundwave";
import { isGuestOrdersEnabled } from "@/server/guest/config";

export const metadata: Metadata = { title: "Orders | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function OrdersPage() {
  if (!getAccountConfig()) return <AccountUnavailable title="Orders" />;
  return <OrdersWorkspace guestEnabled={isGuestOrdersEnabled()} soundwaveEnabled={Boolean(getSoundwaveStorageOrigin())} />;
}
