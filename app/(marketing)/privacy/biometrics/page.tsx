import type { Metadata } from "next";
import Link from "next/link";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { readMemoraPublicApi } from "@/lib/memora-public-api";
import { readCurrentPersonalizationPolicies } from "@/lib/personalization-policies";
import { findConsentText, findPrivacyNotice } from "@/lib/personalization-policy-content";

export const metadata: Metadata = { title: "Biometric policies | Memora" };
export const dynamic = "force-dynamic";

export default async function BiometricPoliciesPage() {
  const policies = await readCurrentPersonalizationPolicies(readMemoraPublicApi).catch(() => null);
  const documents = policies ? [
    { label: "Privacy notice", version: policies.privacyNoticeVersion, content: findPrivacyNotice(policies.privacyNoticeVersion) },
    { label: "Fingerprint consent", version: policies.consentPolicyVersion, content: findConsentText(policies.consentPolicyVersion, "FINGERPRINT_PROCESSING") },
    { label: "SoundWave consent", version: policies.consentPolicyVersion, content: findConsentText(policies.consentPolicyVersion, "SOUNDWAVE_PROCESSING") },
  ] : [];

  return (
    <main className="min-h-dvh bg-ring-background text-ring-primary">
      <header className="mx-auto w-full max-w-6xl px-6 py-6 md:px-10">
        <Link href="/" aria-label="Memora home">
          <MemoraLogo />
        </Link>
      </header>
      <section className="mx-auto w-full max-w-3xl px-6 pt-12 pb-20 md:px-10 md:pt-20" aria-labelledby="biometric-policies-title">
        <h1 id="biometric-policies-title" className="font-serif text-4xl font-medium tracking-tight sm:text-5xl">
          Biometric policies
        </h1>
        <p className="mt-4 text-base leading-relaxed text-shop-muted">
          The privacy notice and consent terms for Fingerprint and SoundWave personalization.
        </p>
        <Link className="mt-3 inline-block text-sm font-medium underline underline-offset-4" href="/privacy/requests">Submit a privacy request</Link>
        {policies ? (
          <div className="mt-8 divide-y divide-ring-primary/10 border-y border-ring-primary/10">
            {documents.map(({ label, version, content }) => <section key={label} className="grid gap-2 py-4">
              <h2 className="wrap-anywhere font-medium">{content?.title ?? label}</h2>
              <p className="wrap-anywhere font-mono text-sm">Version {version}</p>
              {content ? content.paragraphs.map((paragraph, index) => <p key={index} className="wrap-anywhere leading-relaxed">{paragraph}</p>)
                : <p className="text-sm text-shop-muted">The text for this version is currently unavailable.</p>}
            </section>)}
          </div>
        ) : (
          <p role="status" className="mt-8 rounded-lg border border-ring-primary/10 px-4 py-3 text-sm leading-relaxed">
            Current versions are temporarily unavailable. Refresh the page to try again.
          </p>
        )}
      </section>
    </main>
  );
}
