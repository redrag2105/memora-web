import type { Metadata } from "next";
import Link from "next/link";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { readMemoraPublicApi } from "@/lib/memora-public-api";
import { readCurrentPersonalizationPolicies } from "@/lib/personalization-policies";

export const metadata: Metadata = { title: "Biometric policy versions | Memora" };
export const dynamic = "force-dynamic";

export default async function BiometricPoliciesPage() {
  const policies = await readCurrentPersonalizationPolicies(readMemoraPublicApi).catch(() => null);

  return (
    <main className="min-h-dvh bg-ring-background text-ring-primary">
      <header className="mx-auto w-full max-w-6xl px-6 py-6 md:px-10">
        <Link href="/" aria-label="Memora home">
          <MemoraLogo />
        </Link>
      </header>
      <section className="mx-auto w-full max-w-3xl px-6 pt-12 pb-20 md:px-10 md:pt-20" aria-labelledby="biometric-policies-title">
        <h1 id="biometric-policies-title" className="font-serif text-4xl font-medium tracking-tight sm:text-5xl">
          Biometric policy versions
        </h1>
        <p className="mt-4 text-base leading-relaxed text-shop-muted">
          Current version references for Fingerprint and SoundWave personalization.
        </p>
        {policies ? (
          <dl className="mt-8 divide-y divide-ring-primary/10 border-y border-ring-primary/10">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 py-4">
              <dt className="font-medium">Privacy notice</dt>
              <dd className="wrap-anywhere font-mono text-sm">{policies.privacyNoticeVersion}</dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 py-4">
              <dt className="font-medium">Consent policy</dt>
              <dd className="wrap-anywhere font-mono text-sm">{policies.consentPolicyVersion}</dd>
            </div>
          </dl>
        ) : (
          <p role="status" className="mt-8 rounded-lg border border-ring-primary/10 px-4 py-3 text-sm leading-relaxed">
            Current versions are temporarily unavailable. Refresh the page to try again.
          </p>
        )}
      </section>
    </main>
  );
}
