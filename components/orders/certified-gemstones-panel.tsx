import { formatVND } from "@/lib/formatters";
import { certifiedReservationLocked, certifiedReservationReleased } from "@/lib/prototype/certified-gemstones";
import type { PrototypeOrderRecord } from "@/lib/prototype/orders";

const deadline = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

export function CertifiedGemstonesPanel({ record, at }: { record: PrototypeOrderRecord; at: string }) {
  const reservation = record.certifiedReservation;
  if (!reservation) return null;
  const locked = certifiedReservationLocked(record);
  const expired = Date.parse(at) >= reservation.expiresAt;
  const cancelled = record.plain?.cancellations?.at(-1)?.decision?.result === "approved";
  const status = certifiedReservationReleased(record) ? "Released"
    : cancelled ? "Recorded in order history"
    : locked ? "Secured for production"
    : expired ? "Availability needs rechecking"
    : `${reservation.state === "held" ? "Held" : "Reserved"} until ${deadline.format(reservation.expiresAt)} (HCMC)`;
  return (
    <section aria-labelledby="order-certified-gemstones" className="min-w-0 space-y-3 rounded-3xl border border-ring-primary/10 bg-white/75 p-5 wrap-anywhere sm:p-7">
      <h2 id="order-certified-gemstones" className="font-serif text-2xl">Certified gemstones</h2>
      <p className="text-sm font-medium">{status}</p>
      {!locked && !cancelled && reservation.state === "held" && <p className="text-sm text-shop-muted">
        We’ll check the exact stones again when you confirm the final quote.
      </p>}
      {!locked && !cancelled && expired && reservation.state === "reserved" && <p className="text-sm text-shop-muted">
        The atelier will check the same stones before authorizing production.
      </p>}
      <dl className="divide-y divide-ring-primary/10 text-sm">
        {reservation.stones.map((stone) => <div key={stone.ringId} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-2">
          <dt>Ring {record.items.findIndex(({ id }) => id === stone.ringId) + 1} · {stone.certificate}</dt>
          <dd className="text-shop-muted">{formatVND(stone.price)}</dd>
        </div>)}
      </dl>
    </section>
  );
}
