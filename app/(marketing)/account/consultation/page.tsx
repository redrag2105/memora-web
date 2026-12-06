import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountConsultation } from "@/components/account/account-consultation";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isGuestConsultationEnabled } from "@/server/guest/config";

export const metadata: Metadata = { title: "Consultation | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function AccountConsultationPage() {
  if (!isAccountConsultationEnabled()) notFound();
  return (
    <main className="min-h-svh bg-ring-background px-5 pb-14 text-ring-primary sm:px-8">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 py-6">
        <Link href="/" aria-label="Memora home"><MemoraLogo /></Link>
        <Link href="/account" className="text-sm font-semibold underline underline-offset-4">Back to Account</Link>
      </header>
      <div className="mx-auto mt-8 max-w-3xl sm:mt-12">
        <h1 className="font-serif text-4xl leading-tight sm:text-5xl">Consultation</h1>
        <AccountConsultation canMoveGuest={isGuestConsultationEnabled()} />
      </div>
    </main>
  );
}
