import { formatVND } from "@/lib/formatters";
import { LIFETIME_POLISHING, type RingBenefitOptions } from "@/lib/prototype/ring-benefit-options";

export function RingBenefitSummary({ benefits }: { benefits?: RingBenefitOptions }) {
  const care = benefits?.maintenancePlan === LIFETIME_POLISHING.code;
  if (!care && !benefits?.memoryEnabled) return null;
  return (
    <ul className="space-y-1 text-sm">
      {care && <li className="flex flex-wrap justify-between gap-x-3">
        <span>{LIFETIME_POLISHING.label}</span>
        <span>{formatVND(LIFETIME_POLISHING.price)}</span>
      </li>}
      {benefits?.memoryEnabled && <li className="flex flex-wrap justify-between gap-x-3">
        <span>Digital Memory</span><span>Included</span>
      </li>}
    </ul>
  );
}
