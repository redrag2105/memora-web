import { GuestOrderSync } from "@/components/account/guest-order-sync";
import { accountDestination } from "@/lib/account-destination";
import { guestOrderSyncPath } from "@/lib/guest-order-sync";

export default async function GuestOrderSyncPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = accountDestination((await searchParams).next);
  return <GuestOrderSync returnTo={next && !next.startsWith(guestOrderSyncPath) ? next : "/order-status"} />;
}
