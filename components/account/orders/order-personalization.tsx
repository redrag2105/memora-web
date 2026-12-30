import { fingerprintSubmitted, hasFingerprint } from "@/lib/orders/mainflow";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { AccountConsentAcceptance } from "@/components/account/account-consent-acceptance";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useOrdersLocation } from "./order-gallery-navigation";
import type { AccountOrderView } from "@/lib/account-orders";
import { ringFolioReturn } from "@/lib/orders/order-return";
import { useVisibleStatusCheck } from "../use-visible-status-check";

const fingerprintMessages = {
  PENDING: "Visit Memora with no appointment needed. Choose your fingerprint with our team.",
  ACCEPTED: "Fingerprint captured. We’re preparing it for engraving.",
  PROCESSING: "Fingerprint captured. We’re preparing it for engraving.",
  READY: "Keep the placement or adjust scale and rotation. Submit once to start crafting.",
  PROCESSING_FAILED: "We couldn’t prepare this fingerprint. Contact your Memora store for help.",
};

// Decorative linework only. Biometric data stays in Studio.
function FingerprintEtching() {
  return <svg aria-hidden viewBox="0 0 300 245" fill="none" stroke="currentColor" strokeLinecap="round">
    <g transform="rotate(19 150 122)">
      {Array.from({ length: 15 }, (_, i) => {
        const r = 93 - i * 6;
        const left = 150 - r;
        const right = 150 + r;
        return <path key={i} strokeWidth={i % 4 === 0 ? 2.5 : 1.75}
          strokeDasharray={`${45 + (i * 47) % 190} 5 ${55 + i * 2} 6 400`}
          d={`M${left - 21 - i * 2} ${140 + i * 6} Q${left} ${130 + i * 6} ${left} 111
            A${r} ${r * 1.04} 0 0 1 ${right} 111 Q${right} ${138 + i * 4} ${right - 8 - i * 2.65} ${158 + i * 5}`} />;
      })}
    </g>
  </svg>;
}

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
    {(!consentComplete || (!fingerprints.some(ring => result.fingerprintSources?.some(s => s.ringId === ring.id && s.status === "READY")) &&
      (result.consents.state !== "ready" || !result.consents.value.length))) &&
      <AccountConsentAcceptance key={order.id} orderId={order.id} complete={consentComplete}
        openAfterPayment={consent?.state === "pending"} refresh={refresh} />}
    {fingerprints.filter(({ review }) => !fingerprintSubmitted(review?.status)).map((ring) => {
      const status = result.fingerprintSources?.find(({ ringId }) => ringId === ring.id)?.status;
      const message = status ? fingerprintMessages[status] : result.personalizationSources.state === "ready"
        ? fingerprintMessages.PENDING : "We’re checking the fingerprint status for this ring.";
      return <article key={ring.id}>
        <FingerprintEtching />
        <div>
          <span>Ring {String(ring.itemNo).padStart(2,"0")} · {ring.templateName}</span>
          <h3>{status === "READY" ? <>Your fingerprint is <em>ready</em></> : <>Your <em>fingerprint</em></>}</h3>
          <p>{message}</p>
        </div>
        {status === "READY" && <aside><StorefrontLink href={ring.currentVersionId ? `/orders/${order.id}/personalize?${new URLSearchParams({ ring: ring.id,
            version: ring.currentVersionId, return: `/orders?${search}` })}` : ringFolioReturn(`/orders?${search}`, order.id, ring.id)}>
          Open Fingerprint Studio <ArrowUpRight size={18} aria-hidden />
        </StorefrontLink>
          <small><ShieldCheck size={17} aria-hidden /> Consent recorded</small>
        </aside>}
      </article>;
    })}
  </div>;
}
