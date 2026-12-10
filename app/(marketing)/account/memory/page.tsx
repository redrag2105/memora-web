import type { Metadata } from "next";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AccountMemoryCards } from "@/components/account/account-memory-cards";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { buttonVariants } from "@/components/ui/button";
import { getAccountConfig } from "@/server/account/config";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Memory cards | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AccountMemoryPage({ searchParams }: { searchParams: Promise<{ card?: string | string[]; page?: string | string[] }> }) {
  if (!getAccountConfig()) notFound();
  const { card, page } = await searchParams;
  const selection = { cardId: z.uuid().safeParse(card).data,
    page: z.string().regex(/^[1-9]\d{0,8}$/).transform(Number).safeParse(page).data ?? 1 };
  return (
    <main className={cn(customerUi.page, "pb-16")}>
      <div className={cn(customerUi.container, "max-w-4xl pt-8 sm:pt-12")}>
        <Link href="/profile" className={buttonVariants({ variant: "customer-tertiary", size: "customer", className: "mb-2 px-2" })}>My Memora</Link>
        <CustomerPageHeading>Memory Cards</CustomerPageHeading>
        <AccountMemoryCards key={JSON.stringify(selection)} initialSelection={selection} />
      </div>
    </main>
  );
}
