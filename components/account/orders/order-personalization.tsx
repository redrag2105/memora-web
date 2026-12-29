import { fingerprintSubmitted, hasFingerprint } from "@/lib/orders/mainflow";
import { Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountConsentAcceptance } from "@/components/account/account-consent-acceptance";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useOrdersLocation } from "./order-gallery-navigation";
import type { AccountOrderView } from "@/lib/account-orders";
import { ringFolioReturn } from "@/lib/orders/order-return";
import { OrderRecordGroup } from "./account-order-records";
import { useVisibleStatusCheck } from "../use-visible-status-check";

const fingerprintMessages = {
  PENDING: "Visit Memora with no appointment needed. Choose your fingerprint with our team.",
  ACCEPTED: "Fingerprint captured. We’re preparing it for engraving.",
  PROCESSING: "Fingerprint captured. We’re preparing it for engraving.",
  READY: "Your fingerprint is ready. Keep the placement or adjust only scale and rotation. Submit once to release this ring for crafting.",
  PROCESSING_FAILED: "We couldn’t prepare this fingerprint. Contact your Memora store for help.",
};

export function OrderPersonalization({ result, refresh }: {
  result: AccountOrderView; refresh: () => void;
}) {
  const { order, personalizationConsent: consent } = result;
  const search = useOrdersLocation();
  const consentComplete = consent?.state === "complete";
  const accepted = new Set(consent?.acceptedRingIds ?? []);
  const fingerprints = result.rings.filter(({ id, personalizationPackage }) => accepted.has(id) && hasFingerprint(personalizationPackage));
  const checkingFingerprint = fingerprints.some(({ id, review }) => (!review || review.status === "DRAFT") &&
    !result.fingerprintSources?.some(({ ringId, status }) => ringId === id && (status === "READY" || status === "PROCESSING_FAILED")));
  useVisibleStatusCheck(order.id, checkingFingerprint, refresh,
    { delay: 5000, interval: 6000, maximum: 30_000 });

  return <div className="grid gap-3">
    {(!consentComplete || result.consents.state !== "ready" || !result.consents.value.length) &&
      <AccountConsentAcceptance key={order.id} orderId={order.id} complete={consentComplete}
        openAfterPayment={consent?.state === "pending"} refresh={refresh} />}
    {fingerprints.filter(({ review }) => !fingerprintSubmitted(review?.status)).map((ring) => {
      const status = result.fingerprintSources?.find(({ ringId }) => ringId === ring.id)?.status;
      const message = status ? fingerprintMessages[status] : result.personalizationSources.state === "ready"
        ? fingerprintMessages.PENDING : "We’re checking the fingerprint status for this ring.";
      return <OrderRecordGroup key={ring.id} icon={Fingerprint} title={`Fingerprint · Ring ${ring.itemNo}`}>
        <p className="mt-1.5 text-sm text-customer-muted">{message}</p>
        {status === "READY" && <Button asChild variant="customer-secondary" size="customer" className="mt-3">
          <StorefrontLink href={ring.currentVersionId ? `/orders/${order.id}/personalize?${new URLSearchParams({ ring: ring.id,
            version: ring.currentVersionId, return: `/orders?${search}` })}` : ringFolioReturn(`/orders?${search}`, order.id, ring.id)}>
            Open Fingerprint Studio
          </StorefrontLink>
        </Button>}
      </OrderRecordGroup>;
    })}
  </div>;
}
