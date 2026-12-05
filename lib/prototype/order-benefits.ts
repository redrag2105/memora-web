import type { OrderReceiving } from "./plain-order";
import type { PrototypeOrderItem } from "./orders";
import type { RingBenefitSelections } from "./ring-benefit-options";
import { allowsDigitalMemory } from "./ring-benefit-options.ts";

export type { RingBenefitSelections } from "./ring-benefit-options";
type BenefitRing = Pick<PrototypeOrderItem, "id" | "personalization">;
type Benefit = {
  ringId: string;
  kind: "warranty" | "maintenance" | "memory";
  status: "awaiting-handover" | "active" | "expired" | "pending-activation";
  startsAt?: string;
  endsAt?: string;
};

export function handoverAnniversary(at: string, years = 1) {
  const offset = 7 * 60 * 60_000;
  const end = new Date(Date.parse(at) + offset);
  const day = end.getUTCDate();
  end.setUTCMonth(end.getUTCMonth() + 12 * years);
  if (end.getUTCDate() < day) end.setUTCDate(0);
  return new Date(end.getTime() - offset).toISOString();
}

export function isMemoryEligible(ring: BenefitRing) {
  return allowsDigitalMemory(ring.personalization.toLowerCase());
}

export function validBenefitSelections(items: BenefitRing[], selected: RingBenefitSelections) {
  return Object.entries(selected).every(([id, terms]) => {
    const item = items.find((ring) => ring.id === id);
    return !!item && !!terms && (terms.maintenancePlan === undefined || terms.maintenancePlan === "LIFETIME_POLISHING") &&
      (terms.maintenancePrice === undefined || (terms.maintenancePlan === "LIFETIME_POLISHING" &&
        Number.isSafeInteger(terms.maintenancePrice) && terms.maintenancePrice > 0)) &&
      (terms.maintenancePolicy === undefined || (terms.maintenancePlan === "LIFETIME_POLISHING" &&
        typeof terms.maintenancePolicy === "string" && !!terms.maintenancePolicy.trim())) &&
      (terms.memoryEnabled === undefined || terms.memoryEnabled === false || (terms.memoryEnabled === true && isMemoryEligible(item)));
  });
}

export function matchesRingIds(items: Pick<PrototypeOrderItem, "id">[], proofIds: string[] | undefined) {
  return !!proofIds && proofIds.length === items.length && items.every((item) => proofIds.includes(item.id));
}

export function ringBenefits(
  items: BenefitRing[],
  selected: RingBenefitSelections | undefined,
  handover: OrderReceiving["handover"],
  at = new Date().toISOString(),
): Benefit[] {
  const proofIds = handover?.ringItemIds;
  const started = handover?.reference && handover.appointmentId && Number.isFinite(Date.parse(handover.at)) &&
    matchesRingIds(items, proofIds)
    ? handover.at : undefined;
  const endsAt = started ? handoverAnniversary(started) : undefined;
  return items.flatMap((item) => {
    const terms = selected?.[item.id];
    const kinds: Benefit["kind"][] = ["warranty"];
    if (terms?.maintenancePlan === "LIFETIME_POLISHING") kinds.push("maintenance");
    if (terms?.memoryEnabled && isMemoryEligible(item)) kinds.push("memory");
    return kinds.map((kind): Benefit => ({
      ringId: item.id, kind, startsAt: started,
      endsAt: kind === "warranty" ? endsAt : undefined,
      status: !started ? "awaiting-handover" : kind !== "warranty" ? "pending-activation"
        : endsAt && Date.parse(at) >= Date.parse(endsAt) ? "expired" : "active",
    }));
  });
}
