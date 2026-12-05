import type { RingDesign } from "@/components/shop-3d/ring-studio-config";

export const LIFETIME_POLISHING = {
  code: "LIFETIME_POLISHING",
  label: "Lifetime Polishing",
  price: 550_000,
  policyVersion: "memora-polishing-preview-v1",
} as const;

export type RingBenefitOptions = {
  maintenancePlan?: typeof LIFETIME_POLISHING.code;
  memoryEnabled?: boolean;
};

export type QuotedRingBenefits = RingBenefitOptions & { maintenancePrice?: number; maintenancePolicy?: string };
export type RingBenefitSelections = Record<string, QuotedRingBenefits>;

export type ProvisionalQuote = {
  total: number;
  ringTotals: Record<string, number>;
  benefits: RingBenefitSelections;
  reviewedAt?: string;
};

export function allowsDigitalMemory(chosenPackage: unknown) {
  return chosenPackage === "fingerprint" || chosenPackage === "soundwave";
}

export function validDesignBenefits(design: { package: unknown; maintenancePlan?: unknown; memoryEnabled?: unknown }) {
  return (design.maintenancePlan === undefined || design.maintenancePlan === LIFETIME_POLISHING.code) &&
    (design.memoryEnabled === undefined || design.memoryEnabled === false ||
      (design.memoryEnabled === true && allowsDigitalMemory(design.package)));
}

export function withRingPackage(design: RingDesign, chosenPackage: RingDesign["package"]): RingDesign {
  const next = { ...design, package: chosenPackage };
  if (!allowsDigitalMemory(chosenPackage)) delete next.memoryEnabled;
  return next;
}

export function quoteRingBenefits(options: RingBenefitOptions): QuotedRingBenefits {
  return {
    ...(options.maintenancePlan === LIFETIME_POLISHING.code && {
      maintenancePlan: LIFETIME_POLISHING.code, maintenancePrice: LIFETIME_POLISHING.price,
      maintenancePolicy: LIFETIME_POLISHING.policyVersion,
    }),
    ...(options.memoryEnabled && { memoryEnabled: true }),
  };
}

export function selectedCareTotal(selections: RingBenefitSelections) {
  return Object.values(selections).reduce((sum, ring) =>
    sum + (ring.maintenancePlan === LIFETIME_POLISHING.code ? LIFETIME_POLISHING.price : 0), 0);
}

export function snapshotProvisionalQuote(items: { id: string; design: RingDesign; total: number }[]): ProvisionalQuote {
  const benefits = Object.fromEntries(items.flatMap<[string, QuotedRingBenefits]>(({ id, design }) => {
    const selected = quoteRingBenefits({ ...design, memoryEnabled: design.memoryEnabled && allowsDigitalMemory(design.package) });
    return Object.keys(selected).length ? [[id, selected]] : [];
  }));
  return {
    benefits,
    ringTotals: Object.fromEntries(items.map(({ id, total }) => [id, total])),
    total: items.reduce((sum, ring) => sum + ring.total, 0),
  };
}
