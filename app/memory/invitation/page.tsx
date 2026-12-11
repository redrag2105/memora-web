import type { Metadata, Viewport } from "next";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { MemoryRecipient } from "@/components/account/memory-recipient";
import { MemoraLogo } from "@/components/ui/memora-logo";

export const metadata: Metadata = {
  title: "Shared memory | Memora",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";
export const viewport: Viewport = { viewportFit: "cover" };

export default function MemoryInvitationPage() {
  return (
    <main className="min-h-svh bg-ring-background px-5 pt-[env(safe-area-inset-top)] pb-[max(3.5rem,env(safe-area-inset-bottom))] text-ring-primary sm:px-8">
      <header className="mx-auto max-w-5xl py-6">
        <Link href="/" aria-label="Memora home"><MemoraLogo /></Link>
      </header>
      <MemoryRecipient />
    </main>
  );
}
