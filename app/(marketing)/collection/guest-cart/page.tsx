import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GuestCart } from "@/components/collection/guest-cart";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { isGuestCartEnabled } from "@/server/guest/config";

export const metadata: Metadata = { title: "Guest cart | Memora" };
export const dynamic = "force-dynamic";

export default function GuestCartPage() {
  if (!isGuestCartEnabled()) notFound();

  return (
    <main className="min-h-svh bg-ring-background px-5 pb-16 text-ring-primary sm:px-10">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-center justify-between gap-4 py-6">
          <Link href="/" aria-label="Memora home"><MemoraLogo size="md" /></Link>
          <Link href="/collection/catalog" className="text-sm underline decoration-ring-primary/35 underline-offset-4">
            Back to ring catalog
          </Link>
        </header>
        <h1 className="mt-8 font-serif text-5xl leading-tight sm:text-6xl">Guest cart</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ring-primary/80">
          Review and adjust the plain rings saved in this guest session.
        </p>
        <GuestCart />
      </div>
    </main>
  );
}
