"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Dialog } from "radix-ui";
import {
  ArrowRight,
  AudioLines,
  Check,
  Clock3,
  Fingerprint,
  MapPin,
  PackageCheck,
  SlidersHorizontal,
  Sparkles,
  Truck,
  X,
} from "lucide-react";
import { AccountFooter } from "@/components/account/account-footer";
import { SoundWaveSourceInput } from "@/components/orders/soundwave-source-input";
import { Navbar } from "@/components/ui/navbar";
import { formatVND } from "@/lib/formatters";
import {
  loadAllPrototypeOrders,
  loadPrototypeOrderById,
  ORDER_STORAGE_KEY,
  PROTOTYPE_ORDERS_UPDATED_EVENT,
  changePrototypeOrderRecord,
  type PrototypeOrderRecord,
  type PrototypeOrderSource,
  type PrototypeOrderStatus,
} from "@/lib/prototype/orders";
import {
  canDesignRing, hasSourceConsent, isPersonalizedOrderItem, withReadyOrderSource, withSourceConsent,
  type SoundWaveSelection, type SourceConsent,
} from "@/lib/prototype/personalization-flow";
import { totalPersonalizedPaid } from "@/lib/prototype/personalized-order";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

type OrderFilter = "all" | PrototypeOrderStatus;

function personalizationNames(order: PrototypeOrderRecord): string[] {
  return [
    ...new Set(
      order.items.filter(isPersonalizedOrderItem).map((item) =>
        item.personalization.toLowerCase() === "soundwave"
          ? "SoundWave"
          : "Fingerprint",
      ),
    ),
  ];
}

function personalizationReadyLabel(order: PrototypeOrderRecord): string {
  const names = personalizationNames(order);
  return names.length === 1
    ? `${names[0]} personalization ready`
    : `${names.join(" + ")} personalizations ready`;
}

const statuses: Record<
  PrototypeOrderStatus,
  { label: string; shortLabel: string; detail: string; step: number }
> = {
  "waiting-quote": {
    label: "Awaiting final quote", shortLabel: "Awaiting quote",
    detail: "The atelier is preparing your final quote.", step: 1,
  },
  "order-change-review": {
    label: "Order change under review", shortLabel: "Order change",
    detail: "The atelier is reviewing the change you requested.", step: 3,
  },
  "cancellation-review": {
    label: "Cancellation under review", shortLabel: "Cancellation review",
    detail: "A Manager is reviewing your cancellation request.", step: 0,
  },
  "cancellation-processing": {
    label: "Cancellation in progress", shortLabel: "Cancellation in progress",
    detail: "The request was approved. The atelier is finalizing the cancellation.", step: 0,
  },
  cancelled: {
    label: "Cancelled", shortLabel: "Cancelled",
    detail: "View the order for the cancellation outcome.", step: 0,
  },
  "confirm-quote": {
    label: "Final quote ready", shortLabel: "Review quote",
    detail: "Confirm your final quote before production starts.", step: 1,
  },
  "awaiting-production": {
    label: "Awaiting production", shortLabel: "Awaiting production",
    detail: "Your quote is confirmed. The atelier is preparing to start.", step: 2,
  },
  "final-payment": {
    label: "Ready for final payment", shortLabel: "Final payment",
    detail: "The rings have passed the final quality check.", step: 3,
  },
  "choose-receive-date": {
    label: "Ready to schedule", shortLabel: "Choose a date",
    detail: "Choose a day to receive your rings.", step: 4,
  },
  "date-change-review": {
    label: "Date change under review", shortLabel: "Change review",
    detail: "The atelier is reviewing your request before you choose a new date.", step: 4,
  },
  "rebooking-fee": {
    label: "Rebooking fee due", shortLabel: "Rebooking fee",
    detail: "Review and pay the separate fee before choosing your new delivery date.", step: 4,
  },
  "receive-scheduled": {
    label: "Receiving date booked", shortLabel: "Date booked",
    detail: "Open your order to see the date and handover details.", step: 4,
  },
  "collecting-sources": {
    label: "Personalization needed",
    shortLabel: "Add sources",
    detail: "Add SoundWave audio or arrange fingerprint capture in store.",
    step: 1,
  },
  "personalization-ready": {
    label: "Personalization ready",
    shortLabel: "Personalize",
    detail: "Open the Studio to adjust your personalization and submit your design.",
    step: 2,
  },
  "waiting-acceptance": {
    label: "Awaiting design approval",
    shortLabel: "Design approval",
    detail: "Your submitted ring designs are ready for the atelier to review.",
    step: 3,
  },
  "design-changes": {
    label: "Design changes requested", shortLabel: "Design changes",
    detail: "The atelier left feedback on a ring. Open the Studio to revise it.", step: 3,
  },
  "deposit-2": {
    label: "Second payment due",
    shortLabel: "Payment 2",
    detail: "Open your confirmed final quote to see the remaining installment.",
    step: 4,
  },
  "production-authorized": {
    label: "Ready for production", shortLabel: "Production authorized",
    detail: "The atelier has locked the approved designs and is preparing your rings.", step: 5,
  },
  production: {
    label: "In production",
    shortLabel: "Production",
    detail: "Your ring is being crafted by the atelier.",
    step: 5,
  },
  "waiting-ship": {
    label: "Ready to ship",
    shortLabel: "Ready to ship",
    detail: "Final inspection is complete and the Order is being packed.",
    step: 6,
  },
  shipping: {
    label: "In transit",
    shortLabel: "In transit",
    detail: "Your finished ring is on its way.",
    step: 7,
  },
  completed: {
    label: "Completed",
    shortLabel: "Completed",
    detail: "Your rings have been handed over.",
    step: 8,
  },
};

const filters: OrderFilter[] = [
  "all",
  "collecting-sources",
  "personalization-ready",
  "waiting-acceptance",
  "design-changes",
  "order-change-review",
  "waiting-quote",
  "confirm-quote",
  "deposit-2",
  "awaiting-production",
  "production-authorized",
  "production",
  "final-payment",
  "choose-receive-date",
  "date-change-review",
  "rebooking-fee",
  "receive-scheduled",
  "waiting-ship",
  "shipping",
  "completed",
  "cancellation-review",
  "cancellation-processing",
  "cancelled",
];

const actionableStatuses = new Set<PrototypeOrderStatus>([
  "collecting-sources",
  "personalization-ready",
  "design-changes",
]);

export function PrototypeOrderStatusPage() {
  const [orders, setOrders] = useState<PrototypeOrderRecord[]>([]);
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [activeOrder, setActiveOrder] = useState<PrototypeOrderRecord | null>(
    null,
  );
  const dialogOpener = useRef<HTMLElement>(null);

  useEffect(() => {
    const refresh = () => {
      const latest = loadAllPrototypeOrders();
      setOrders(latest);
      setActiveOrder((current) => current ? latest.find((order) => order.id === current.id && actionableStatuses.has(order.status)) ?? null : null);
    };
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      refresh();
      const requested = new URLSearchParams(window.location.search).get("order");
      const order = requested ? loadPrototypeOrderById(requested) : null;
      if (order && actionableStatuses.has(order.status)) setActiveOrder(order);
    });
    const onStorage = (event: StorageEvent) => {
      if (event.key === ORDER_STORAGE_KEY || event.key === null) refresh();
    };
    window.addEventListener(PROTOTYPE_ORDERS_UPDATED_EVENT, refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      cancelled = true;
      window.removeEventListener(PROTOTYPE_ORDERS_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const visibleOrders = useMemo(
    () =>
      filter === "all"
        ? orders
        : orders.filter((order) => order.status === filter),
    [filter, orders],
  );

  const updateOrder = (saved: PrototypeOrderRecord) => {
    setOrders((current) =>
      current.map((order) => (order.id === saved.id ? saved : order)),
    );
    setActiveOrder(saved);
  };

  return (
    <main id="top" className="min-h-screen bg-[#f8f4ed] text-ring-primary">
      <Navbar />
      <section className="border-b border-ring-primary/8 px-5 pt-32 sm:px-8 sm:pt-40">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col justify-between gap-5 pb-9 sm:flex-row sm:items-end sm:pb-12">
            <div>
              <p className={cn(tw.label, "text-ring-accent")}>My Memora</p>
              <h1 className="mt-3 font-serif text-5xl leading-none sm:text-7xl">
                Orders
              </h1>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-shop-muted sm:text-right">
              Follow your rings from order confirmation to handover.
            </p>
          </div>
          <div className="-mx-5 overflow-x-auto px-5 sm:-mx-8 sm:px-8">
            <div className="flex min-w-max gap-1">
              {filters.map((item) => {
                const active = filter === item;
                const count =
                  item === "all"
                    ? orders.length
                    : orders.filter((order) => order.status === item).length;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setFilter(item)}
                    className={cn(
                      "relative cursor-pointer px-4 py-4 font-sans text-[10px] tracking-[0.16em] uppercase transition-colors",
                      active
                        ? "text-ring-primary"
                        : "text-ring-primary/42 hover:text-ring-primary/75",
                    )}
                  >
                    {item === "all" ? "All" : statuses[item].shortLabel}
                    <span className="ml-2 text-[9px] opacity-45">{count}</span>
                    {active ? (
                      <span className="absolute inset-x-3 bottom-0 h-0.5 bg-ring-accent" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto min-h-[32rem] w-full max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="grid gap-5 lg:grid-cols-2">
          {visibleOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onOpen={(opener) => {
                dialogOpener.current = opener;
                setActiveOrder(order);
              }}
            />
          ))}
        </div>
      </section>
      <AccountFooter />

      {activeOrder ? (
        <OrderActionDialog
          key={activeOrder.id}
          order={activeOrder}
          onClose={() => setActiveOrder(null)}
          onRestoreFocus={() => dialogOpener.current?.focus()}
          onUpdate={updateOrder}
        />
      ) : null}
    </main>
  );
}

function OrderCard({
  order,
  onOpen,
}: {
  order: PrototypeOrderRecord;
  onOpen: (opener: HTMLElement) => void;
}) {
  const status = statuses[order.status];
  const steps = order.plain ? 5 : 8;
  const activeStep = order.plain && order.status === "production" ? 2
    : order.plain && order.status === "completed" ? 5 : status.step;
  const firstItem = order.items[0];
  const actionable = actionableStatuses.has(order.status);
  const formattedDate = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(order.createdAt));

  return (
    <article
      onClick={actionable ? (event) => onOpen(event.currentTarget) : undefined}
      onKeyDown={(event) => {
        if (actionable && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onOpen(event.currentTarget);
        }
      }}
      role={actionable ? "button" : undefined}
      tabIndex={actionable ? 0 : undefined}
      className={cn(
        "group overflow-hidden rounded-[1.75rem] border border-ring-primary/9 bg-white/72 shadow-[0_18px_54px_rgba(10,21,25,0.06)] transition-all outline-none",
        actionable &&
          "cursor-pointer hover:-translate-y-0.5 hover:border-ring-accent/45 hover:shadow-[0_24px_64px_rgba(10,21,25,0.1)] focus-visible:ring-2 focus-visible:ring-ring-accent/35",
      )}
    >
      <div className="grid min-h-72 sm:grid-cols-[10.5rem_1fr]">
        <div className="relative min-h-52 overflow-hidden bg-[#e7ded1] sm:min-h-full">
          <Image
            src={firstItem.thumbnailUrl}
            alt={firstItem.name}
            fill
            sizes="(max-width: 640px) 100vw, 168px"
            className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          />
          {order.items.length > 1 ? (
            <span className="absolute right-3 bottom-3 rounded-full bg-ring-secondary/78 px-3 py-1.5 font-sans text-[9px] tracking-[0.16em] text-white uppercase backdrop-blur-md">
              +{order.items.length - 1} ring
            </span>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className={cn(tw.label, "text-ring-accent")}>
                  {order.orderNumber}
                </p>
                {order.source === "customer" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-800/8 px-2 py-1 text-[9px] font-medium text-emerald-800">
                    <Sparkles size={10} /> Your Order
                  </span>
                ) : null}
              </div>
              <h2 className="mt-2 font-serif text-2xl wrap-anywhere">
                {order.items.map((item) => item.name).join(" + ")}
              </h2>
              <p className="mt-1 text-xs text-shop-muted wrap-anywhere">
                {order.items.map((item) => item.personalization).join(" + ")}
                {order.items.length === 2 && order.sourcePlan
                  ? order.sourcePlan === "shared"
                    ? " · Shared source"
                    : " · Separate sources"
                  : ""}
              </p>
            </div>
            <StatusIcon status={order.status} />
          </div>

          <div className="mt-5 rounded-2xl bg-ring-background/78 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium">
                {order.status === "personalization-ready"
                  ? personalizationReadyLabel(order)
                  : status.label}
              </p>
              {status.step > 0 && <span className="text-[10px] text-shop-muted">
                {activeStep}/{steps}
              </span>}
            </div>
            {status.step > 0 && <div className={cn("mt-3 grid gap-1", order.plain ? "grid-cols-5" : "grid-cols-8")}>
              {Array.from({ length: steps }, (_, index) => (
                <span
                  key={index}
                  className={cn(
                    "h-1 rounded-full",
                    index < activeStep
                      ? "bg-ring-accent"
                      : "bg-ring-primary/10",
                  )}
                />
              ))}
            </div>}
            <p className="mt-3 text-xs leading-relaxed text-shop-muted">
              {status.detail}
            </p>
          </div>

          <div className="mt-auto flex items-end justify-between gap-4 pt-5">
            <div className="text-xs text-shop-muted">
              <p>{formattedDate}</p>
              <p className="mt-1">
                {order.status === "cancelled" || order.status === "cancellation-processing" ? null : order.plain
                  ? order.plain.payment ? `Paid · ${formatVND(order.plain.payment.amount)}`
                    : order.plain.appointment ? `Booked for ${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(order.plain.appointment.date + "T00:00:00+07:00"))}`
                      : "No deposit due"
                  : order.personalized ? `Paid · ${formatVND(totalPersonalizedPaid(order.personalized))}`
                    : `Deposit paid · ${formatVND(order.depositPaid)}`}
              </p>
            </div>
            <div className="text-right">
              <p className="font-serif text-xl">{formatVND(order.total)}</p>
              {actionable ? (
                <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium tracking-[0.14em] text-ring-accent uppercase">
                  Continue <ArrowRight size={12} />
                </span>
              ) : order.source === "customer" ? (
                <Link
                  href={`/orders/${encodeURIComponent(order.id)}`}
                  onClick={(event) => event.stopPropagation()}
                  className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium tracking-[0.14em] text-ring-accent uppercase hover:text-ring-primary"
                >
                  View Order <ArrowRight size={12} />
                </Link>
              ) : (
                <span className="mt-2 block text-[9px] tracking-[0.14em] text-ring-primary/30 uppercase">
                  Sample Order
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function OrderActionDialog({
  order,
  onClose,
  onRestoreFocus,
  onUpdate,
}: {
  order: PrototypeOrderRecord;
  onClose: () => void;
  onRestoreFocus: () => void;
  onUpdate: (order: PrototypeOrderRecord) => void;
}) {
  const [sourceError, setSourceError] = useState<string>();

  const updateSource = async (change: (current: PrototypeOrderRecord) => PrototypeOrderRecord) => {
    setSourceError(undefined);
    try {
      onUpdate(await changePrototypeOrderRecord(order.id, change));
    } catch (problem) {
      setSourceError(problem instanceof Error ? problem.message : "Your changes couldn’t be saved. Try again.");
    }
  };

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-ring-secondary/55 backdrop-blur-[5px]" />
        <Dialog.Content aria-describedby={undefined} onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }} className="fixed top-1/2 left-1/2 z-[91] flex max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-2xl -translate-1/2 flex-col overflow-hidden rounded-[1.75rem] border border-ring-accent/20 bg-[#f8f4ed] text-ring-primary shadow-[0_30px_100px_rgba(0,0,0,0.3)] outline-none">
        <header className="flex items-start justify-between gap-3 border-b border-ring-primary/9 px-4 py-4 sm:px-8 sm:py-5">
          <div>
            <p className={cn(tw.label, "text-ring-accent")}>
              {order.orderNumber}
            </p>
            <Dialog.Title className="mt-2 font-serif text-3xl">
              {order.status === "personalization-ready"
                ? personalizationReadyLabel(order)
                : statuses[order.status].label}
            </Dialog.Title>
          </div>
          <Dialog.Close
            type="button"
            aria-label="Close"
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-ring-primary/12 text-ring-primary/55 hover:border-ring-accent hover:text-ring-primary"
          >
            <X size={16} />
          </Dialog.Close>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-8 sm:py-6">
          {sourceError && <p role="alert" className="mb-4 text-sm text-red-700">{sourceError}</p>}
          <SourceCollection order={order}
            onConsent={(source, decision) => updateSource((current) => withSourceConsent(current, source.id, decision, new Date().toISOString()))}
            onConfirmAudio={(source, selection) => updateSource((current) => withReadyOrderSource(current, source.id, "soundwave", selection))} />
          {order.personalized && <Link className="mt-5 inline-block text-sm font-medium underline underline-offset-4"
            href={`/orders/${encodeURIComponent(order.id)}`}>View order details</Link>}
        </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SourceCollection({
  order,
  onConsent,
  onConfirmAudio,
}: {
  order: PrototypeOrderRecord;
  onConsent: (source: PrototypeOrderSource, decision: SourceConsent["decision"]) => void;
  onConfirmAudio: (source: PrototypeOrderSource, selection: SoundWaveSelection) => void;
}) {
  return (
    <div>
      <p className="text-sm leading-relaxed text-shop-muted">
        Open the Studio for each ring as soon as its personalization is ready.
      </p>
      <div className="mt-6 space-y-3">
        {order.sources.map((source) => {
          const rings = order.items.flatMap((item, index) =>
            source.ringItemIds.includes(item.id) ? [{ item, number: index + 1 }] : [],
          );
          const ready = source.status === "ready";
          const allowed = hasSourceConsent(order, source);
          return (
            <div
              key={source.id}
              className="rounded-2xl border border-ring-primary/9 bg-white/68 p-4 sm:p-5"
            >
              <div className="flex items-start gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ring-accent/12">
                  {source.type === "soundwave" ? (
                    <AudioLines size={20} />
                  ) : (
                    <Fingerprint size={20} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">
                        {source.type === "soundwave" ? "SoundWave" : "Fingerprint"}
                        {source.ringItemIds.length === 2 ? " · Shared" : ""}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-shop-muted wrap-anywhere">
                        {rings.map(({ item, number }) => `Ring ${number} · ${item.name}`).join(" / ")}
                      </p>
                    </div>
                    {ready ? (
                      <span role="status" className="inline-flex items-center gap-1 text-xs text-emerald-700">
                        <Check size={13} /> {source.type === "soundwave" ? "Audio segment saved" : "Captured in store"}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              {!allowed && (
                <div className="mt-4 space-y-3 rounded-xl bg-ring-background/85 p-4 text-sm">
                  <p className="font-medium">Permission to personalize {rings.length === 2 ? "these rings" : "this ring"}</p>
                  {source.consent?.decision === "declined" && (
                    <p role="status" className="leading-relaxed text-shop-muted">
                      Personalization is paused. You can give permission when you’re ready or contact the store for help.
                    </p>
                  )}
                  <p className="leading-relaxed text-shop-muted">
                    Allow Memora to use this {source.type === "fingerprint" ? "fingerprint" : "recording"} to create the engraving for {rings.map(({ number }) => `Ring ${number}`).join(" and ")}.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={cn(tw.btnPrimary, "px-4 py-2.5")}
                      onClick={() => onConsent(source, "granted")}>Allow personalization</button>
                    {source.consent?.decision !== "declined" && (
                      <button type="button" className="cursor-pointer rounded-full border border-ring-primary/15 px-4 py-2.5 text-xs hover:border-ring-accent"
                        onClick={() => onConsent(source, "declined")}>Decline</button>
                    )}
                  </div>
                </div>
              )}

              {allowed && !ready && source.type === "soundwave" && (
                <SoundWaveSourceInput rings={rings.map(({ item, number }) => ({ id: item.id, number }))}
                  onConfirm={(selection) => onConfirmAudio(source, selection)} />
              )}

              {allowed && !ready && source.type === "fingerprint" && (
                <div className="mt-4 rounded-xl bg-ring-background/85 p-4">
                  <p className="flex items-center gap-2 text-xs font-medium">
                    <MapPin size={14} className="shrink-0 text-ring-accent" /> Visit a Memora store
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-shop-muted">
                    Store staff will capture and upload your fingerprint. You can open the Studio as soon as it is ready.
                  </p>
                </div>
              )}

              {ready && rings.map(({ item, number }) =>
                item.personalizationConfirmed ? (
                  <p key={item.id} className="mt-3 flex items-center gap-1 text-xs text-shop-muted">
                    <Check size={13} /> Ring {number} design submitted
                  </p>
                ) : canDesignRing(order, item) && (
                  <Link
                    key={item.id}
                    href={`/orders/${encodeURIComponent(order.id)}/personalize?ring=${encodeURIComponent(item.id)}`}
                    className={cn(tw.btnPrimary, "mt-3 inline-flex max-w-full items-center gap-2 px-4 py-2.5 text-center")}
                  >
                    {order.personalized?.rings.find((ring) => ring.id === item.id)?.previous.length ? "Revise" : "Design"} Ring {number} <ArrowRight size={14} className="shrink-0" />
                  </Link>
                ),
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatusIcon({ status }: { status: PrototypeOrderStatus }) {
  const className =
    "grid size-10 shrink-0 place-items-center rounded-full bg-ring-accent/12 text-ring-primary";
  if (status === "completed") {
    return (
      <span className={className}>
        <Check size={17} />
      </span>
    );
  }
  if (status === "shipping" || status === "waiting-ship") {
    return (
      <span className={className}>
        <Truck size={17} />
      </span>
    );
  }
  if (status === "production") {
    return (
      <span className={className}>
        <PackageCheck size={17} />
      </span>
    );
  }
  if (status === "personalization-ready") {
    return (
      <span className={className}>
        <SlidersHorizontal size={17} />
      </span>
    );
  }
  return (
    <span className={className}>
      <Clock3 size={17} />
    </span>
  );
}
