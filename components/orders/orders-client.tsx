"use client";

import React, { useState } from "react";
import { Order } from "@/types/order-types";
import {
  Package,
  ChevronRight,
  Clock,
  CheckCircle2,
  Truck,
  XCircle,
  Sprout,
} from "lucide-react";
import Link from "next/link";

const statusConfig: Record<string, any> = {
  ALL: { label: "All" },
  PENDING: {
    icon: Clock,
    color: "text-amber-500",
    bg: "bg-amber-50",
    label: "Pending",
  },
  PAID: {
    icon: CheckCircle2,
    color: "text-blue-500",
    bg: "bg-blue-50",
    label: "Paid",
  },
  SHIPPING: {
    icon: Truck,
    color: "text-purple-500",
    bg: "bg-purple-50",
    label: "Shipping",
  },
  COMPLETED: {
    icon: CheckCircle2,
    color: "text-green-500",
    bg: "bg-green-50",
    label: "Completed",
  },
  CANCELLED: {
    icon: XCircle,
    color: "text-red-500",
    bg: "bg-red-50",
    label: "Cancelled",
  },
};

interface OrdersClientProps {
  initialOrders: Order[];
}

export default function OrdersClient({ initialOrders }: OrdersClientProps) {
  const [activeTab, setActiveTab] = useState("ALL");

  const filteredOrders =
    activeTab === "ALL"
      ? initialOrders
      : initialOrders.filter((order) => (order as any).status === activeTab);

  return (
    <>
      {/* Status Filter Tabs */}
      <div className="mb-8 no-scrollbar flex gap-2 overflow-x-auto pb-2">
        {Object.keys(statusConfig).map((status) => (
          <button
            key={status}
            onClick={() => setActiveTab(status)}
            className={`rounded-full px-5 py-2.5 text-sm font-medium whitespace-nowrap transition-all ${
              activeTab === status
                ? "bg-orchid-main text-white shadow-md shadow-orchid-main/20"
                : "border border-ink/5 bg-white text-ink-light hover:border-orchid-main/30 hover:text-ink"
            }`}
          >
            {statusConfig[status].label}
            {status === "ALL"
              ? ` (${initialOrders.length})`
              : ` (${initialOrders.filter((o) => o.status === status).length})`}
          </button>
        ))}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="rounded-3xl border border-ink/5 bg-white py-20 text-center shadow-sm">
          <div className="mb-4 inline-flex rounded-full bg-paper-dark p-4">
            <Package className="h-10 w-10 text-ink-light/40" />
          </div>
          <h3 className="text-xl font-semibold text-ink">
            {activeTab === "ALL"
              ? "No orders found"
              : `No "${statusConfig[activeTab].label.toLowerCase()}" orders`}
          </h3>
          <p className="mt-2 mb-6 text-ink-light">
            Start shopping to create your first order!
          </p>
          <Link
            href="/shop"
            className="rounded-full bg-orchid-main px-6 py-3 font-medium text-white transition-colors hover:bg-orchid-deep"
          >
            Go to Collection
          </Link>
        </div>
      ) : (
        <div className="grid gap-6">
          {filteredOrders.map((order) => {
            const config = statusConfig[(order as any).status] || statusConfig.PENDING;
            const StatusIcon = config.icon || Clock;

            return (
              <div
                key={(order as any).id}
                className="group overflow-hidden rounded-[24px] border border-ink/5 bg-white shadow-[0_2px_15px_-3px_rgba(0,0,0,0.07)] transition-all duration-300 hover:border-orchid-main/20 hover:shadow-[0_10px_30px_-10px_rgba(74,121,95,0.15)] active:scale-[0.995]"
              >
                {/* Order Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/5 bg-paper/30 px-6 py-4 backdrop-blur-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orchid-main/5">
                      <Package className="h-5 w-5 text-orchid-main" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="text-sm font-bold tracking-tight text-ink"
                          title={(order as any).order_code}
                        >
                          #{(order as any).order_code}
                        </span>
                        <span className="rounded-md bg-paper-dark px-2 py-0.5 text-xs font-medium text-ink-light/70">
                          {(order as any).order_items.length}{" "}
                          {(order as any).order_items.length > 1 ? "items" : "item"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium tracking-wider text-ink-light/60 uppercase">
                        Placed on{" "}
                        {new Date((order as any).created_at).toLocaleDateString(
                          "en-US",
                          {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          },
                        )}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase ${config.bg} ${config.color}`}
                  >
                    <StatusIcon className="h-3.5 w-3.5" />
                    {config.label}
                  </div>
                </div>

                {/* Order Items Preview */}
                <div className="space-y-4 px-6 py-4">
                  {(order as any).order_items.map((item: any, idx: any) => (
                    <div key={idx} className="group/item flex gap-4">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-orchid-main/10 bg-orchid-main/5 shadow-inner">
                        <Sprout className="h-8 w-8 text-orchid-main/40 transition-transform duration-500 group-hover/item:scale-110 group-hover/item:text-orchid-main" />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col justify-center">
                        <h4 className="truncate text-sm font-semibold text-ink transition-colors group-hover/item:text-orchid-main">
                          {item.product_name_snapshot}
                        </h4>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="rounded bg-paper-dark/50 px-1.5 py-0.5 text-xs text-ink-light">
                            Qty: {item.quantity}
                          </span>
                          <span className="text-xs text-ink-light">•</span>
                          <span className="text-xs font-medium text-orchid-deep">
                            {Number(item.unit_price).toLocaleString("en-US")}{" "}
                            VNĐ
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Order Footer */}
                <div className="flex items-center justify-between border-t border-ink/5 bg-paper/10 px-6 py-4">
                  <div>
                    <span className="text-[10px] font-bold tracking-widest text-ink-light uppercase">
                      Total Amount
                    </span>
                    <p className="mt-1 text-lg leading-none font-black text-orchid-deep">
                      {Number((order as any).total_amount).toLocaleString("en-US")}{" "}
                      <span className="text-xs font-bold">VNĐ</span>
                    </p>
                  </div>
                  <Link
                    href={`/orders/${(order as any).id}`}
                    className="group/btn inline-flex items-center gap-2 rounded-xl bg-orchid-main px-5 py-2.5 text-xs font-bold tracking-widest text-white uppercase transition-all duration-300 hover:bg-orchid-deep hover:shadow-lg hover:shadow-orchid-main/20"
                  >
                    View Details
                    <ChevronRight className="h-3.5 w-3.5 transform transition-transform group-hover/btn:translate-x-1" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
