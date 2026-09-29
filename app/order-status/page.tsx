"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import Image from "next/image";
import Link from "next/link";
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
  Upload,
  X,
} from "lucide-react";
import { AccountFooter } from "@/components/account/account-footer";
import { Navbar } from "@/components/ui/navbar";
import { formatVND } from "@/lib/formatters";
import {
  loadAllPrototypeOrders,
  PROTOTYPE_ORDERS_UPDATED_EVENT,
  savePrototypeOrderRecord,
  withPrototypeSourceStatus,
  type PrototypeOrderRecord,
  type PrototypeOrderSource,
  type PrototypeOrderStatus,
} from "@/lib/prototype/orders";
import { tw } from "@/lib/ui/bioring-tw";
import { useDialogScrollLock } from "@/lib/ui/use-dialog-scroll-lock";
import { cn } from "@/lib/utils";

type OrderFilter = "all" | PrototypeOrderStatus;

function personalizationNames(order: PrototypeOrderRecord): string[] {
  return [
    ...new Set(
      order.items.map((item) =>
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

function personalizationReadyHeading(order: PrototypeOrderRecord): string {
  const names = personalizationNames(order);
  return names.length === 1
    ? `Your ${names[0]} personalization is ready`
    : `Your ${names.join(" and ")} personalizations are ready`;
}

const statuses: Record<
  PrototypeOrderStatus,
  { label: string; shortLabel: string; detail: string; step: number }
> = {
  "collecting-sources": {
    label: "Personalization needed",
    shortLabel: "Add sources",
    detail: "Add SoundWave audio or arrange fingerprint capture in store.",
    step: 1,
  },
  "source-review": {
    label: "Sources under review",
    shortLabel: "Source review",
    detail: "The atelier is checking the submitted personalization sources.",
    step: 2,
  },
  "personalization-ready": {
    label: "Personalization ready",
    shortLabel: "Personalize",
    detail: "Adjust the processed result inside the engraving surface.",
    step: 3,
  },
  "waiting-acceptance": {
    label: "Awaiting atelier approval",
    shortLabel: "Approval",
    detail: "Your personalization design is ready for atelier approval.",
    step: 4,
  },
  "deposit-2": {
    label: "Second payment due",
    shortLabel: "Payment 2",
    detail: "The next 40% payment is ready after design approval.",
    step: 5,
  },
  production: {
    label: "In production",
    shortLabel: "Production",
    detail: "Your ring is being crafted by the atelier.",
    step: 6,
  },
  "waiting-ship": {
    label: "Ready to ship",
    shortLabel: "Ready to ship",
    detail: "Final inspection is complete and the Order is being packed.",
    step: 7,
  },
  shipping: {
    label: "In transit",
    shortLabel: "In transit",
    detail: "Your finished ring is on its way.",
    step: 8,
  },
  completed: {
    label: "Completed",
    shortLabel: "Completed",
    detail: "This Order has been delivered.",
    step: 9,
  },
};

const filters: OrderFilter[] = [
  "all",
  "collecting-sources",
  "source-review",
  "personalization-ready",
  "waiting-acceptance",
  "deposit-2",
  "production",
  "waiting-ship",
  "shipping",
  "completed",
];

const actionableStatuses = new Set<PrototypeOrderStatus>([
  "collecting-sources",
  "personalization-ready",
]);

export default function OrdersPage() {
  const [orders, setOrders] = useState<PrototypeOrderRecord[]>([]);
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [activeOrder, setActiveOrder] = useState<PrototypeOrderRecord | null>(
    null,
  );

  useEffect(() => {
    const refresh = () => setOrders(loadAllPrototypeOrders());
    queueMicrotask(refresh);
    window.addEventListener(PROTOTYPE_ORDERS_UPDATED_EVENT, refresh);
    return () =>
      window.removeEventListener(PROTOTYPE_ORDERS_UPDATED_EVENT, refresh);
  }, []);

  const visibleOrders = useMemo(
    () =>
      filter === "all"
        ? orders
        : orders.filter((order) => order.status === filter),
    [filter, orders],
  );

  const updateOrder = (next: PrototypeOrderRecord) => {
    setOrders((current) =>
      current.map((order) => (order.id === next.id ? next : order)),
    );
    setActiveOrder(next);
    savePrototypeOrderRecord(next);
  };

  return (
    <main id="top" className="min-h-screen bg-[#f8f4ed] text-ring-primary">
      <Navbar />
      <section className="border-b border-ring-primary/8 px-5 pt-32 sm:px-8 sm:pt-40">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col justify-between gap-5 pb-9 sm:flex-row sm:items-end sm:pb-12">
            <div>
              <p className={cn(tw.label, "text-ring-accent")}>Your account</p>
              <h1 className="mt-3 font-serif text-5xl leading-none sm:text-7xl">
                Orders
              </h1>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-shop-muted sm:text-right">
              Follow every ring from personalization to delivery.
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
              onOpen={() =>
                actionableStatuses.has(order.status)
                  ? setActiveOrder(order)
                  : undefined
              }
            />
          ))}
        </div>
      </section>
      <AccountFooter />

      {activeOrder ? (
        <OrderActionDialog
          order={activeOrder}
          onClose={() => setActiveOrder(null)}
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
  onOpen: () => void;
}) {
  const status = statuses[order.status];
  const firstItem = order.items[0];
  const actionable = actionableStatuses.has(order.status);
  const formattedDate = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(order.createdAt));

  return (
    <article
      onClick={actionable ? onOpen : undefined}
      onKeyDown={(event) => {
        if (actionable && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onOpen();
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
              <h2 className="mt-2 truncate font-serif text-2xl">
                {order.items.map((item) => item.name).join(" + ")}
              </h2>
              <p className="mt-1 truncate text-xs text-shop-muted">
                {order.items.map((item) => item.personalization).join(" + ")}
                {order.items.length === 2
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
              <span className="text-[10px] text-shop-muted">
                {status.step}/9
              </span>
            </div>
            <div className="mt-3 grid grid-cols-9 gap-1">
              {Array.from({ length: 9 }, (_, index) => (
                <span
                  key={index}
                  className={cn(
                    "h-1 rounded-full",
                    index < status.step
                      ? "bg-ring-accent"
                      : "bg-ring-primary/10",
                  )}
                />
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-shop-muted">
              {status.detail}
            </p>
          </div>

          <div className="mt-auto flex items-end justify-between gap-4 pt-5">
            <div className="text-xs text-shop-muted">
              <p>{formattedDate}</p>
              <p className="mt-1">
                Deposit paid · {formatVND(order.depositPaid)}
              </p>
            </div>
            <div className="text-right">
              <p className="font-serif text-xl">{formatVND(order.total)}</p>
              {actionable ? (
                <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium tracking-[0.14em] text-ring-accent uppercase">
                  Continue <ArrowRight size={12} />
                </span>
              ) : order.status === "source-review" ? (
                <span className="mt-2 block text-[9px] tracking-[0.14em] text-ring-primary/35 uppercase">
                  Review in progress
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
  onUpdate,
}: {
  order: PrototypeOrderRecord;
  onClose: () => void;
  onUpdate: (order: PrototypeOrderRecord) => void;
}) {
  useDialogScrollLock();

  const submitSource = (source: PrototypeOrderSource) => {
    onUpdate(withPrototypeSourceStatus(order, source.id, "submitted"));
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-ring-secondary/55 p-3 backdrop-blur-[5px] sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Continue Order ${order.orderNumber}`}
        className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] border border-ring-accent/20 bg-[#f8f4ed] shadow-[0_30px_100px_rgba(0,0,0,0.3)]"
      >
        <header className="flex items-start justify-between gap-5 border-b border-ring-primary/9 px-6 py-5 sm:px-8">
          <div>
            <p className={cn(tw.label, "text-ring-accent")}>
              {order.orderNumber}
            </p>
            <h2 className="mt-2 font-serif text-3xl">
              {order.status === "personalization-ready"
                ? personalizationReadyLabel(order)
                : statuses[order.status].label}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 cursor-pointer place-items-center rounded-full border border-ring-primary/12 text-ring-primary/55 hover:border-ring-accent hover:text-ring-primary"
          >
            <X size={16} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-8">
          {order.status === "collecting-sources" ? (
            <SourceCollection order={order} onSubmitSource={submitSource} />
          ) : null}

          {order.status === "personalization-ready" ? (
            <div className="text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-ring-accent/12">
                <SlidersHorizontal size={22} />
              </span>
              <h3 className="mt-5 font-serif text-3xl">
                {personalizationReadyHeading(order)}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-shop-muted">
                The real processed personalization is ready. Adjust its
                position, scale, and rotation while viewing it on the ring in
                the 3D Studio.
              </p>
              <Link
                href={`/orders/${encodeURIComponent(order.id)}/personalize`}
                className={cn(
                  tw.btnPrimary,
                  "mt-7 inline-flex w-full items-center justify-center gap-2 px-6 py-3.5",
                )}
              >
                Open personalization Studio <ArrowRight size={14} />
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SourceCollection({
  order,
  onSubmitSource,
}: {
  order: PrototypeOrderRecord;
  onSubmitSource: (source: PrototypeOrderSource) => void;
}) {
  return (
    <div>
      <p className="text-sm leading-relaxed text-shop-muted">
        Every required source is tracked independently. A shared source appears
        once and is applied to both rings; separate sources remain separate.
      </p>
      <div className="mt-6 space-y-3">
        {order.sources.map((source) => {
          const names = order.items
            .filter((item) => source.ringItemIds.includes(item.id))
            .map((item) => item.name)
            .join(" + ");
          const submitted = source.status !== "pending";
          return (
            <div
              key={source.id}
              className="rounded-2xl border border-ring-primary/9 bg-white/68 p-5"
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
                      <p className="text-sm font-medium capitalize">
                        {source.type}
                        {source.ringItemIds.length === 2 ? " · Shared" : ""}
                      </p>
                      <p className="mt-1 truncate text-xs text-shop-muted">
                        {names}
                      </p>
                    </div>
                    {submitted ? (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                        <Check size={13} /> Submitted
                      </span>
                    ) : null}
                  </div>

                  {!submitted && source.type === "soundwave" ? (
                    <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full border border-ring-accent/45 px-4 py-2.5 font-sans text-[9px] tracking-[0.18em] uppercase transition-colors hover:bg-ring-accent/10">
                      <Upload size={13} /> Upload audio
                      <input
                        type="file"
                        accept="audio/*"
                        className="sr-only"
                        onChange={(event: ChangeEvent<HTMLInputElement>) => {
                          if (event.target.files?.length)
                            onSubmitSource(source);
                        }}
                      />
                    </label>
                  ) : null}

                  {!submitted && source.type === "fingerprint" ? (
                    <div className="mt-4 rounded-xl bg-ring-background/85 p-4">
                      <p className="flex items-center gap-2 text-xs font-medium">
                        <MapPin size={14} className="text-ring-accent" /> Visit
                        a BioRing store
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-shop-muted">
                        Fingerprints must be captured in person by Store Staff;
                        customers cannot upload them.
                      </p>
                      <button
                        type="button"
                        onClick={() => onSubmitSource(source)}
                        className="mt-3 font-sans text-[9px] tracking-[0.16em] text-ring-accent uppercase hover:text-ring-primary"
                      >
                        Simulate completed store capture
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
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
