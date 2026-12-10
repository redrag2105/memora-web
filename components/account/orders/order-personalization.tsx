import { AudioLines, BookHeart, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountConsentAcceptance } from "@/components/account/account-consent-acceptance";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useOrdersLocation } from "./order-gallery-navigation";
import type { AccountOrderView } from "@/lib/account-orders";
import { OrderRecordGroup } from "./account-order-records";

export function OrderPersonalization({ result, refresh, openRing, soundwaveEnabled }: {
  result: AccountOrderView; refresh: () => void; openRing: (ringId: string) => void; soundwaveEnabled: boolean;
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

  return <div className="grid gap-3">
    {(!consentComplete || result.consents.state !== "ready" || !result.consents.value.length) &&
      <AccountConsentAcceptance key={`${order.id}:${consentComplete}`} orderId={order.id} complete={consentComplete} refresh={refresh} />}
    {uploadScopes.map((scope) => {
      const [first, second] = scope.rings;
      return <OrderRecordGroup key={first.id} icon={AudioLines}
        title={second ? `SoundWave recording · Rings ${first.itemNo} and ${second.itemNo}` : `SoundWave recording · Ring ${first.itemNo}`}>
        <Button asChild variant="customer-secondary" size="customer" className="mt-2">
          <StorefrontLink href={`/orders/${order.id}/personalize?${new URLSearchParams({ upload: first.id, return: `/order-status?${search}` })}`}>
            Open Audio Studio
          </StorefrontLink>
        </Button>
      </OrderRecordGroup>;
    })}
    {recorded.map((ring) => <OrderRecordGroup key={ring.id} icon={AudioLines} title={`SoundWave recording · Ring ${ring.itemNo}`}>
      <p className="mt-1.5 text-sm text-customer-muted">Your recording is uploaded. Open your ring to check processing and personalize its engraving.</p>
      <Button type="button" variant="customer-secondary" size="customer" className="mt-2" onClick={() => openRing(ring.id)}>View Ring {ring.itemNo}</Button>
    </OrderRecordGroup>)}
    {unavailable && <div role="status" className="rounded-lg border border-ring-accent/45 bg-ring-background-warm px-4 py-3 text-sm">
      <p className="font-semibold">SoundWave upload is temporarily unavailable</p>
      <p className="mt-1 text-customer-muted">Your consent is recorded. Refresh the order to check the recording step again.</p>
      <Button type="button" variant="customer-tertiary" size="customer" className="mt-1 px-0" onClick={refresh}>Refresh order</Button>
    </div>}
    {fingerprints.map((ring) => <OrderRecordGroup key={ring.id} icon={Fingerprint} title={`Fingerprint · Ring ${ring.itemNo}`}>
      <p className="mt-1.5 text-sm text-customer-muted">Visit a Memora store to capture your fingerprint. You can design the engraving once the store uploads it.</p>
    </OrderRecordGroup>)}
    {memory.length > 0 && <OrderRecordGroup icon={BookHeart} title="Digital Memory and WebAR">
      <p className="mt-1.5 text-sm text-customer-muted">
        Included with {memory.length === 1 ? `Ring ${memory[0].itemNo}` : `Rings ${memory.map(({ itemNo }) => itemNo).join(" and ")}`} at no extra charge.
      </p>
    </OrderRecordGroup>}
  </div>;
}
