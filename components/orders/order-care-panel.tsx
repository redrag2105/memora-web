import { isMemoryEligible, ringBenefits, type RingBenefitSelections } from "@/lib/prototype/order-benefits";
import { formatVND } from "@/lib/formatters";
import type { PrototypeOrderItem } from "@/lib/prototype/orders";
import type { OrderReceiving } from "@/lib/prototype/plain-order";

const formatDay = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Ho_Chi_Minh" });
const names = { warranty: "12-month warranty", maintenance: "Lifetime Polishing", memory: "Digital Memory" };

export function OrderCarePanel({ items, selected, handover, at, activatedPolishing }: {
  items: PrototypeOrderItem[];
  selected?: RingBenefitSelections;
  handover: OrderReceiving["handover"];
  at: string;
  activatedPolishing?: Record<string, { at: string }>;
}) {
  const benefits = ringBenefits(items, selected, handover, at);
  if (!benefits.length) return null;
  return (
    <section className="min-w-0 space-y-4 rounded-3xl border border-ring-primary/10 bg-white/75 p-5 wrap-anywhere sm:p-7"
      aria-labelledby="order-care-heading">
      <h2 id="order-care-heading" className="font-serif text-2xl">Care for your rings</h2>
      {items.map((item, index) => (
        <div key={item.id} className="space-y-2 border-t border-ring-primary/10 pt-3 text-sm">
          <h3 className="font-medium">Ring {index + 1} · {item.name}</h3>
          <dl className="space-y-2">
            {benefits.filter((benefit) => benefit.ringId === item.id).map(({ kind, status, startsAt, endsAt }) => {
              const maintenancePrice = selected?.[item.id]?.maintenancePrice;
              return (
                <div key={kind} className="space-y-0.5">
                  <dt className="flex flex-wrap justify-between gap-x-3">
                    <span>{names[kind]}</span>
                    {kind === "maintenance" && maintenancePrice !== undefined && <span>{formatVND(maintenancePrice)}</span>}
                    {kind === "memory" && <span>Included</span>}
                  </dt>
                  <dd className="text-shop-muted">
                    {status === "active" && startsAt && endsAt
                      ? `Active · ${formatDay.format(new Date(startsAt))} to ${formatDay.format(new Date(endsAt))}`
                      : status === "expired" && endsAt ? `Ended ${formatDay.format(new Date(endsAt))}`
                        : status === "pending-activation" ? kind === "maintenance" && activatedPolishing?.[item.id] ? "Active" : "Activation pending"
                          : "Starts after handover"}
                  </dd>
                  {kind === "maintenance" && <dd className="text-shop-muted">Two completed polishings per 12 months.</dd>}
                </div>
              );
            })}
          </dl>
        </div>
      ))}
    </section>
  );
}

export function QuoteBenefitPreview({ items, selected, onChange }: {
  items: PrototypeOrderItem[];
  selected: RingBenefitSelections;
  onChange: (next: RingBenefitSelections) => void;
}) {
  return (
    <fieldset className="space-y-3 text-sm">
      <legend className="font-medium">Sample quote benefits</legend>
      <p className="text-shop-muted">Selected plan prices are added to the sample subtotal.</p>
      {items.map((ring, index) => {
        const terms = selected[ring.id] ?? {};
        return <div key={ring.id} className="space-y-2 rounded-xl border border-ring-primary/10 p-3">
          <p className="font-medium">Ring {index + 1} · {ring.name}</p>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={terms.maintenancePlan === "LIFETIME_POLISHING"} onChange={(event) => onChange({
              ...selected, [ring.id]: { memoryEnabled: terms.memoryEnabled,
                maintenancePlan: event.target.checked ? "LIFETIME_POLISHING" : undefined },
            })} /> Lifetime Polishing
          </label>
          {isMemoryEligible(ring) && <label className="flex items-center gap-2">
            <input type="checkbox" checked={!!terms.memoryEnabled} onChange={(event) => onChange({
              ...selected, [ring.id]: { ...terms, memoryEnabled: event.target.checked },
            })} /> Digital Memory
          </label>}
        </div>;
      })}
    </fieldset>
  );
}
