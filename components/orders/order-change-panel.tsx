"use client";

import { useRef, useState } from "react";
import { SIZE_OPTIONS, type RingSize } from "@/components/shop-3d/ring-studio-config";
import { isMemoryEligible } from "@/lib/prototype/order-benefits";
import { loadPrototypeOrderById, orderReference, updatePrototypeOrderChange, type PrototypeOrderRecord } from "@/lib/prototype/orders";
import { canRequestOrderChange, orderChangeBenefits, pendingOrderChange, type OrderChange, type OrderChangeEvent } from "@/lib/prototype/pre-lock-change";
import { formatVND } from "@/lib/formatters";
import { LIFETIME_POLISHING } from "@/lib/prototype/ring-benefit-options";

const field = "block min-h-11 w-full min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3 py-2";
const button = "inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center rounded-full border border-ring-primary/20 px-4 py-2 text-center text-sm font-medium hover:border-ring-accent";
const timestamp = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });

function describeChange(change: OrderChange, rings: PrototypeOrderRecord["items"]) {
  if (change.kind === "receiving") return change.fulfillment.method === "PICKUP"
    ? "Store pickup" : `Home delivery · ${change.fulfillment.address}`;
  const number = rings.findIndex(({ id }) => id === change.ringId) + 1;
  if (change.kind === "size") return `Ring ${number} · Size ${change.size}`;
  const benefit = change.kind === "care" ? LIFETIME_POLISHING.label : "Digital Memory";
  return `Ring ${number} · ${change.enabled ? "Add" : "Remove"} ${benefit}`;
}

export function OrderChangePanel({ record, onChange }: {
  record: PrototypeOrderRecord;
  onChange: (record: PrototypeOrderRecord) => void;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<OrderChange["kind"]>("size");
  const [selectedRingId, setSelectedRingId] = useState("");
  const [receiving, setReceiving] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const workflow = record.plain ?? record.personalized;
  if (!workflow) return null;
  const requests = workflow.changeReview?.requests ?? [];
  const canRequest = canRequestOrderChange(record);
  if (!canRequest && !requests.length) return null;
  const pending = pendingOrderChange(workflow);
  const latest = requests.at(-1);
  const rings = kind === "memory" ? record.items.filter(isMemoryEligible) : record.items;
  const ring = rings.find(({ id }) => id === selectedRingId) ?? rings[0];
  const terms = ring && orderChangeBenefits(record)?.[ring.id];
  const enabled = kind === "care" ? !!terms?.maintenancePlan : terms?.memoryEnabled === true;
  const canSelectMemory = record.items.some(isMemoryEligible);
  const resize = latest?.change.kind === "size" ? latest.change : undefined;
  const needsStudio = resize && record.personalized?.rings.some(({ id, current }) => id === resize.ringId && current.state === "draft");

  async function save(event: OrderChangeEvent) {
    setError("");
    try {
      const next = await updatePrototypeOrderChange(record.id, event);
      setOpen(false);
      onChange(next);
      heading.current?.focus();
    } catch (problem) {
      const current = loadPrototypeOrderById(record.id);
      if (current) onChange(current);
      setError(problem instanceof Error ? problem.message : "The change could not be saved. Please try again.");
    }
  }

  return (
    <section aria-labelledby="order-change-heading" className="min-w-0 space-y-4 rounded-3xl border border-ring-primary/10 bg-white/75 p-5 wrap-anywhere sm:p-7">
      <h2 ref={heading} id="order-change-heading" tabIndex={-1} className="font-serif text-2xl">Order changes</h2>
      {latest && <div role="status" className="space-y-2 rounded-xl bg-ring-background p-3 text-sm leading-relaxed">
        <p className="font-medium">{latest.review ? latest.review.decision === "approved" ? "Change approved" : "Change declined" : "Change under review"}</p>
        <p>{describeChange(latest.change, record.items)}</p>
        {latest.review?.reason && <p className="text-shop-muted">{latest.review.reason}</p>}
        {pending && <p className="text-shop-muted">Your current order details stay in place while the atelier reviews this request. Quote and payment actions are paused.</p>}
        {canRequest && latest.review?.decision === "approved" && !workflow.quote && (
          <p className="text-shop-muted">{needsStudio ? "Open the updated ring in the Studio and submit it for review before the atelier issues your quote."
            : "The atelier will prepare a final quote using your updated details."}</p>
        )}
      </div>}
      {requests.length > 1 && <details className="text-sm">
        <summary className="cursor-pointer font-medium">Previous requests</summary>
        <ul className="mt-2 divide-y divide-ring-primary/10">
          {requests.slice(0, -1).reverse().map((entry) => <li className="space-y-1 py-2" key={entry.id}>
            <p>{describeChange(entry.change, record.items)}</p>
            <p className="text-shop-muted">{timestamp.format(Date.parse(entry.requestedAt))} · {entry.review?.decision === "approved" ? "Approved" : "Declined"}</p>
            {entry.review?.reason && <p className="text-shop-muted">{entry.review.reason}</p>}
          </li>)}
        </ul>
      </details>}
      {canRequest && !pending && !open && <div className="space-y-3">
        {!latest && <p className="text-sm text-shop-muted">Request a different size, ring benefit or receiving method before production is locked.</p>}
        <button type="button" className={button} onClick={() => setOpen(true)}>Request an order change</button>
      </div>}
      {canRequest && !pending && open && <form className="space-y-4 text-sm" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        let change: OrderChange;
        if (kind === "receiving") change = { kind, fulfillment: receiving === "PICKUP" ? { method: receiving }
          : { method: receiving, address: String(data.get("address") ?? "") } };
        else if (!ring) return;
        else if (kind === "size") change = { kind, ringId: ring.id, size: data.get("size") as RingSize };
        else change = { kind, ringId: ring.id, enabled: !enabled };
        save({ type: "request-change", id: orderReference("CHANGE-"), change });
      }}>
        <label className="block space-y-1">What would you like to change?
          <select value={kind} onChange={(event) => { setKind(event.target.value as OrderChange["kind"]); setError(""); }} className={field}>
            <option value="size">Ring size</option>
            <option value="care">Lifetime Polishing</option>
            {canSelectMemory && <option value="memory">Digital Memory</option>}
            <option value="receiving">Receiving method or address</option>
          </select>
        </label>
        {kind !== "receiving" && ring && <label className="block space-y-1">Ring
          <select className={field} value={ring.id} onChange={(event) => setSelectedRingId(event.target.value)}>
            {rings.map(({ id, name }) => <option key={id} value={id}>Ring {record.items.findIndex((item) => item.id === id) + 1} · {name}</option>)}
          </select>
        </label>}
        {kind === "size" && ring && <label className="block space-y-1">New ring size
          <select className={field} name="size" key={ring.id} defaultValue="" required>
            <option value="" disabled>Choose a size · Current size {ring.size}</option>
            {SIZE_OPTIONS.filter((size) => size !== ring.size).map((size) => <option value={size} key={size}>{size}</option>)}
          </select>
        </label>}
        {(kind === "care" || kind === "memory") && ring && <p className="rounded-xl bg-ring-background p-3">
          {describeChange({ kind, ringId: ring.id, enabled: !enabled }, record.items)}
          {kind === "care" && !enabled && ` · ${formatVND(LIFETIME_POLISHING.price)}`}
        </p>}
        {kind === "receiving" && <>
          <label className="block space-y-1">New receiving method
            <select className={field} value={receiving} onChange={(event) => setReceiving(event.target.value === "DELIVERY" ? "DELIVERY" : "PICKUP")}>
              <option value="PICKUP">Store pickup</option>
              <option value="DELIVERY">Home delivery</option>
            </select>
          </label>
          {receiving === "DELIVERY" && <label className="block space-y-1">Delivery address
            <textarea name="address" required maxLength={300} autoComplete="street-address" className={field} rows={3} />
          </label>}
        </>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={`${button} bg-ring-primary text-white`}>Send change request</button>
          <button type="button" className={button} onClick={() => { setOpen(false); setError(""); heading.current?.focus(); }}>Cancel</button>
        </div>
      </form>}
      {process.env.NODE_ENV === "development" && pending && (
        <details className="space-y-3 rounded-xl border border-ring-primary/10 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Local change review preview</summary>
          <form className="space-y-3" onSubmit={(event) => {
            event.preventDefault();
            const submitter = (event.nativeEvent as SubmitEvent).submitter;
            const decision = submitter?.getAttribute("value") === "rejected" ? "rejected" : "approved";
            const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
            if (decision === "rejected" && !reason) {
              setError("Enter a reason for declining this change.");
              event.currentTarget.querySelector("textarea")?.focus();
              return;
            }
            save({ type: "review-change", id: pending.id, decision, reason });
          }}>
            <label className="block space-y-1">Review note (required to decline)
              <textarea className={field} name="reason" maxLength={1000} rows={2} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" value="approved" className={button}>Approve change</button>
              <button type="submit" value="rejected" className={button}>Decline change</button>
            </div>
          </form>
        </details>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </section>
  );
}
