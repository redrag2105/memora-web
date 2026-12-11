import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AccountMemoryCards } from "@/components/account/account-memory-cards";
import { AccountBreadcrumb, AccountListHeader, AccountPageShell } from "@/components/account/account-page-shell";
import { getAccountConfig } from "@/server/account/config";

export const metadata: Metadata = { title: "My Memories | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AccountMemoryPage({ searchParams }: { searchParams: Promise<{ card?: string | string[]; page?: string | string[]; order?: string | string[] }> }) {
  if (!getAccountConfig()) notFound();
  const { card, page, order } = await searchParams;
  const cardId = z.uuid().safeParse(card).data;
  const selection = { cardId, orderId: cardId ? z.uuid().safeParse(order).data : undefined,
    page: z.string().regex(/^[1-9]\d{0,8}$/).transform(Number).safeParse(page).data ?? 1 };
  return (
    <AccountPageShell>
      {selection.cardId ? <>
        <AccountBreadcrumb current="My Memories" />
        <h1 className="sr-only">My Memories</h1>
      </> : <AccountListHeader title="My Memories" />}
      <AccountMemoryCards key={JSON.stringify(selection)} initialSelection={selection} />
    </AccountPageShell>
  );
}
