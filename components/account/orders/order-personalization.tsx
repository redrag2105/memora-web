import { AudioLines, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountConsentAcceptance } from "@/components/account/account-consent-acceptance";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useOrdersLocation } from "./order-gallery-navigation";
import type { AccountOrderView } from "@/lib/account-orders";
import { ringFolioReturn } from "@/lib/orders/order-return";
import { OrderRecordGroup } from "./account-order-records";
import { useVisibleStatusCheck } from "../use-visible-status-check";

const fingerprintMessages = {
  PENDING: "Visit a Memora store to have your fingerprint captured.",
  ACCEPTED: "Fingerprint captured. We’re preparing it for engraving.",
  PROCESSING: "Fingerprint captured. We’re preparing it for engraving.",
  READY: "Your fingerprint is ready. Open your ring design to review the engraving.",
  PROCESSING_FAILED: "We couldn’t prepare this fingerprint. Contact your Memora store for help.",
};

export function OrderPersonalization({ result, refresh, soundwaveEnabled }: {
  result: AccountOrderView; refresh: () => void; soundwaveEnabled: boolean;
}) {
  const { order, personalizationConsent: consent, recordedSoundwaveRings = [] } = result;
  const search = useOrdersLocation();
  const consentComplete = consent?.state === "complete";
  const accepted = new Set(consent?.acceptedRingIds ?? []);
  const uploadScopes = soundwaveEnabled ? result.soundwaveUploadScopes ?? [] : [];
  const fingerprints = result.rings.filter(({ id, personalizationPackage }) => accepted.has(id) && personalizationPackage === "FINGERPRINT");
  const soundwaves = result.rings.filter(({ id, personalizationPackage }) => accepted.has(id) && personalizationPackage === "SOUNDWAVE");
  const recorded = soundwaves.filter(({ id }) => recordedSoundwaveRings.includes(id));
  const studioRing = soundwaveEnabled && (soundwaves.find((ring) => uploadScopes.some(({ rings }) => rings.some(({ id }) => id === ring.id))) ??
    recorded.find(({ review }) => !review || ["DRAFT", "READY_FOR_REVIEW", "CHANGES_REQUESTED"].includes(review.status)) ?? recorded[0]);
  const unavailable = soundwaves.some(({ id }) => !recordedSoundwaveRings.includes(id) &&
    !uploadScopes.some(({ rings }) => rings.some((ring) => ring.id === id)));
  const checkingFingerprint = fingerprints.some(({ id, review }) => (!review || review.status === "DRAFT") &&
    !result.fingerprintSources?.some(({ ringId, status }) => ringId === id && (status === "READY" || status === "PROCESSING_FAILED")));
  useVisibleStatusCheck(order.id, (soundwaveEnabled && unavailable) || checkingFingerprint, refresh,
    { delay: 5000, interval: 6000, maximum: 30_000 });

  return <div className="grid gap-3">
    {(!consentComplete || result.consents.state !== "ready" || !result.consents.value.length) &&
      <AccountConsentAcceptance key={order.id} orderId={order.id} complete={consentComplete}
        openAfterPayment={consent?.state === "pending"} refresh={refresh} />}
    {studioRing && <OrderRecordGroup icon={AudioLines} title="SoundWave Studio">
      <p className="mt-1.5 text-sm text-customer-muted">{soundwaves.length > 1 ? "Record audio and design each ring’s engraving in the same Studio." :
        "Add your recording and design the engraving for this ring."}</p>
      <Button asChild variant="customer-secondary" size="customer" className="mt-3">
        <StorefrontLink href={`/orders/${order.id}/personalize?${new URLSearchParams({ upload: studioRing.id, return: `/order-status?${search}` })}`}>
          Open SoundWave Studio
        </StorefrontLink>
      </Button>
    </OrderRecordGroup>}
    {unavailable && <div role="status" className="rounded-lg border border-ring-accent/45 bg-ring-background-warm px-4 py-3 text-sm">
      <p className="font-semibold">SoundWave upload is temporarily unavailable</p>
      <p className="mt-1 text-customer-muted">{soundwaveEnabled ? "Your consent is recorded. We’ll check again automatically." : "Your consent is recorded. Recording uploads are currently unavailable."}</p>
    </div>}
    {fingerprints.filter(({ review }) => !review || review.status === "DRAFT" || review.status === "CHANGES_REQUESTED").map((ring) => {
      const status = result.fingerprintSources?.find(({ ringId }) => ringId === ring.id)?.status;
      const message = status ? fingerprintMessages[status] : result.personalizationSources.state === "ready"
        ? fingerprintMessages.PENDING : "We’re checking the fingerprint status for this ring.";
      return <OrderRecordGroup key={ring.id} icon={Fingerprint} title={`Fingerprint · Ring ${ring.itemNo}`}>
        <p className="mt-1.5 text-sm text-customer-muted">{message}</p>
        {status === "READY" && <Button asChild variant="customer-secondary" size="customer" className="mt-3">
          <StorefrontLink href={ring.currentVersionId ? `/orders/${order.id}/personalize?${new URLSearchParams({ ring: ring.id,
            version: ring.currentVersionId, return: `/order-status?${search}` })}` : ringFolioReturn(`/order-status?${search}`, order.id, ring.id)}>
            Open Fingerprint Studio
          </StorefrontLink>
        </Button>}
      </OrderRecordGroup>;
    })}
  </div>;
}
