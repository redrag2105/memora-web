import { AudioLines, BookHeart, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountConsentAcceptance } from "@/components/account/account-consent-acceptance";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useOrdersLocation } from "./order-gallery-navigation";
import type { AccountOrderView } from "@/lib/account-orders";
import { OrderRecordGroup } from "./account-order-records";
import { useVisibleStatusCheck } from "../use-visible-status-check";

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
  const memory = result.rings.filter(({ id, memoryEnabled }) => memoryEnabled && accepted.has(id));
  const unavailable = soundwaves.some(({ id }) => !recordedSoundwaveRings.includes(id) &&
    !uploadScopes.some(({ rings }) => rings.some((ring) => ring.id === id)));
  useVisibleStatusCheck(order.id, soundwaveEnabled && unavailable, refresh, { delay: 5000, interval: 6000, maximum: 30_000 });

  return <div className="grid gap-3">
    {(!consentComplete || result.consents.state !== "ready" || !result.consents.value.length) &&
      <AccountConsentAcceptance key={`${order.id}:${consentComplete}`} orderId={order.id} complete={consentComplete} refresh={refresh} />}
    {uploadScopes.map((scope) => {
      const [first, second] = scope.rings;
      return <OrderRecordGroup key={first.id} icon={AudioLines}
        title={second ? `SoundWave recording · Rings ${first.itemNo} and ${second.itemNo}` : `SoundWave recording · Ring ${first.itemNo}`}>
        <Button asChild variant="customer-secondary" size="customer" className="mt-2">
          <StorefrontLink href={`/orders/${order.id}/personalize?${new URLSearchParams({ upload: first.id, return: `/order-status?${search}` })}`}>
            Open SoundWave Studio
          </StorefrontLink>
        </Button>
      </OrderRecordGroup>;
    })}
    {recorded.some(({ review }) => !review || review.status === "DRAFT") && <OrderRecordGroup icon={AudioLines} title="SoundWave recording received">
      <p className="mt-1.5 text-sm text-customer-muted">Open your ring designs to check processing and work on the engraving.</p>
    </OrderRecordGroup>}
    {unavailable && <div role="status" className="rounded-lg border border-ring-accent/45 bg-ring-background-warm px-4 py-3 text-sm">
      <p className="font-semibold">SoundWave upload is temporarily unavailable</p>
      <p className="mt-1 text-customer-muted">{soundwaveEnabled ? "Your consent is recorded. We’ll check again automatically." : "Your consent is recorded. Recording uploads are currently unavailable."}</p>
    </div>}
    {fingerprints.filter(({ review }) => !review || review.status === "DRAFT").map((ring) =>
      <OrderRecordGroup key={ring.id} icon={Fingerprint} title={`Fingerprint · Ring ${ring.itemNo}`}>
        <p className="mt-1.5 text-sm text-customer-muted">If your fingerprint hasn’t been captured, visit a Memora store to get started.</p>
      </OrderRecordGroup>)}
    {memory.length > 0 && <OrderRecordGroup icon={BookHeart} title="Digital Memory and WebAR">
      <p className="mt-1.5 text-sm text-customer-muted">
        Included with {memory.length === 1 ? `Ring ${memory[0].itemNo}` : `Rings ${memory.map(({ itemNo }) => itemNo).join(" and ")}`} at no extra charge.
      </p>
    </OrderRecordGroup>}
  </div>;
}
