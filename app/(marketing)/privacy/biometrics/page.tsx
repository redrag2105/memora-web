import type { Metadata } from "next";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { Button } from "@/components/ui/button";
import { customerUi } from "@/lib/ui/memora-tw";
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
    <main className={customerUi.page}>
      <section className="mx-auto w-full max-w-3xl px-6 pt-8 pb-20 sm:pt-12 md:px-10" aria-labelledby="biometric-policies-title">
        <CustomerPageHeading id="biometric-policies-title"
          description="The privacy notice and consent terms for Fingerprint and SoundWave personalization.">Biometric policies</CustomerPageHeading>
        <Button asChild variant="customer-secondary" size="customer" className="mt-4"><Link href="/privacy/requests">Submit a privacy request</Link></Button>
        {policies ? (
          <div className="mt-8 divide-y divide-ring-primary/10 border-y border-ring-primary/10">
            {documents.map(({ label, version, content }) => <section key={label} className="grid gap-2 py-6">
              <h2 className="font-serif text-2xl font-medium wrap-anywhere sm:text-3xl">{content?.title ?? label}</h2>
              <p className="text-sm text-customer-muted tabular-nums wrap-anywhere">Version {version}</p>
              {content ? content.paragraphs.map((paragraph, index) => <p key={index} className="max-w-[67ch] wrap-anywhere leading-relaxed">{paragraph}</p>)
                : <p className="text-sm text-shop-muted">The text for this version is currently unavailable.</p>}
            </section>)}
          </div>
        ) : (
          <CustomerNotice className="mt-8">
            Current versions are temporarily unavailable. Refresh the page to try again.
          </CustomerNotice>
        )}
      </section>
    </main>
  );
}
