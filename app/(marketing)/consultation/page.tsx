import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConsultationWorkspace } from "@/components/account/consultation-workspace";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isGuestConsultationEnabled } from "@/server/guest/config";

export const metadata: Metadata = { title: "Ring consultation | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ view?: string | string[] }>;

export default async function ConsultationPage({ searchParams }: { searchParams: SearchParams }) {
  const account = isAccountConsultationEnabled();
  const guest = isGuestConsultationEnabled();
  if (!account && !guest) notFound();

  const { view } = await searchParams;
  if ((view === "account" && !account) || (view === "guest" && !guest)) notFound();

  const audience = view === "account" || view === "guest" ? view : undefined;

  return (
    <main className="min-h-svh bg-ring-background px-5 pb-14 text-ring-primary sm:px-8">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 py-6">
        <Link href="/" aria-label="Memora home"><MemoraLogo /></Link>
        <Link href="/collection/catalog" className="text-sm font-semibold underline underline-offset-4">Back to Ring catalog</Link>
      </header>
      <div className="mx-auto mt-8 max-w-3xl sm:mt-12">
        <h1 className="font-serif text-4xl leading-tight sm:text-5xl">Ring consultation</h1>
        <ConsultationWorkspace key={audience ?? "automatic"} view={audience} accountEnabled={account} guestEnabled={guest} />
      </div>
    </main>
  );
}
