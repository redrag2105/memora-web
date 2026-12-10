import type { Metadata } from "next";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { MemoryRecipient } from "@/components/account/memory-recipient";
import { MemoraLogo } from "@/components/ui/memora-logo";

export const metadata: Metadata = {
  title: "Shared memory | Memora",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

export default function MemoryInvitationPage() {
  return (
    <main className="min-h-svh bg-ring-background px-5 pb-14 text-ring-primary sm:px-8">
      <header className="mx-auto max-w-5xl py-6">
        <Link href="/" aria-label="Memora home"><MemoraLogo /></Link>
      </header>
      <MemoryRecipient />
    </main>
  );
}
