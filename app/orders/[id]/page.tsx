import React from "react";
import { getOrderById } from "@/server/queries/order-queries";
import {
  Package,
  ChevronLeft,
  Clock,
  CheckCircle2,
  Truck,
  XCircle,
  MapPin,
  Phone,
  User,
  FileText,
  Calendar,
  CreditCard,
  Sprout,
} from "lucide-react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const statusConfig: Record<string, any> = {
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

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cookieStore = await cookies();
  const isAuthenticated =
    cookieStore.has("accessToken") || cookieStore.has("access_token");

  if (!isAuthenticated) {
    redirect("/login?redirect=/orders/" + id);
  }

  const order = await getOrderById(id);

  if (!order) {
    return (
      <div className="min-h-screen bg-paper-dark/20 pt-28 pb-20 text-center">
        <div className="mb-4 inline-flex rounded-full bg-white p-4 shadow-sm">
          <AlertCircle className="h-10 w-10 text-red-400" />
        </div>
        <h2 className="text-2xl font-bold text-ink">Order Not Found</h2>
        <Link
          href="/orders"
          className="mt-4 inline-block text-orchid-main hover:underline"
        >
          {" "}
          Back to Orders{" "}
        </Link>
      </div>
    );
  }

  const config = statusConfig[(order as any).status] || statusConfig.PENDING;
  const StatusIcon = config.icon;

  return (
    <div className="min-h-screen bg-paper-dark/20 pt-28 pb-20">
      <div className="mx-auto max-w-4xl px-6">
        <Link
          href="/orders"
          className="group mb-6 inline-flex items-center text-sm font-medium text-ink-light transition-colors hover:text-orchid-main"
        >
          <ChevronLeft className="mr-1 h-4 w-4 transform transition-transform group-hover:-translate-x-0.5" />
          Back to My Orders
        </Link>

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-bold text-ink">
              Order Details
            </h1>
            <p className="mt-1 flex items-center gap-2 text-ink-light">
              Order Code:{" "}
              <span className="font-mono font-semibold text-ink">
                #{(order as any).orderNumber}
              </span>
            </p>
          </div>
          <div
            className={`flex items-center gap-2 rounded-full px-4 py-2 font-semibold ${config.bg} ${config.color}`}
          >
            <StatusIcon className="h-5 w-5" />
            {config.label}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Main Info */}
          <div className="space-y-6 lg:col-span-2">
            {/* Items List */}
            <div className="overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-sm">
              <div className="flex items-center gap-2 border-b border-ink/5 bg-paper-dark/30 px-6 py-4">
                <Package className="h-5 w-5 text-orchid-main" />
                <h3 className="font-semibold text-ink">Ordered Items</h3>
              </div>
              <div className="divide-y divide-ink/5 px-6 py-4">
                {((order as any).items || (order as any).order_items || []).map(
                  (item: any, idx: number) => (
                    <div
                      key={idx}
                      className="flex gap-4 py-4 first:pt-0 last:pb-0"
                    >
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl border border-orchid-main/10 bg-orchid-main/5">
                        <Sprout className="h-12 w-12 text-orchid-main/30" />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col justify-center">
                        <h4 className="text-lg font-semibold text-ink">
                          {item.productName ||
                            item.product_name_snapshot ||
                            "Product"}
                        </h4>
                        <div className="mt-2 flex items-center justify-between">
                          <p className="text-sm text-ink-light">
                            {Number(
                              item.unitPrice || item.unit_price || 0,
                            ).toLocaleString("en-US")}{" "}
                            VNĐ x {item.quantity}
                          </p>
                          <p className="font-bold text-orchid-main">
                            {Number(
                              item.total || item.total_price || 0,
                            ).toLocaleString("en-US")}{" "}
                            VNĐ
                          </p>
                        </div>
                      </div>
                    </div>
                  ),
                )}
              </div>
              <div className="border-t border-ink/5 bg-paper-dark/10 px-6 py-4">
                <div className="mb-2 flex items-center justify-between text-ink-light">
                  <span>Subtotal</span>
                  <span>
                    {Number(
                      (order as any).total || (order as any).total_amount || 0,
                    ).toLocaleString("en-US")}{" "}
                    VNĐ
                  </span>
                </div>
                <div className="mb-2 flex items-center justify-between text-ink-light">
                  <span>Shipping Fee</span>
                  <span>0 VNĐ</span>
                </div>
                <div className="flex items-center justify-between border-t border-ink/10 pt-2">
                  <span className="font-bold text-ink">Total</span>
                  <span className="text-2xl font-bold text-orchid-deep">
                    {Number(
                      (order as any).total || (order as any).total_amount || 0,
                    ).toLocaleString("en-US")}{" "}
                    VNĐ
                  </span>
                </div>
              </div>
            </div>

            {/* Note */}
            {(order as any).notes && (
              <div className="overflow-hidden rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
                <div className="mb-3 flex items-center gap-2 text-orchid-main">
                  <FileText className="h-5 w-5" />
                  <h3 className="font-semibold text-ink">Order Note</h3>
                </div>
                <p className="text-sm text-ink-light italic">
                  "{(order as any).notes}"
                </p>
              </div>
            )}
          </div>

          {/* Sidebar Info */}
          <div className="space-y-6">
            {/* Recipient Info */}
            <div className="overflow-hidden rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
              <h3 className="mb-4 border-b border-ink/5 pb-2 font-semibold text-ink">
                Delivery Information
              </h3>
              <div className="space-y-4">
                <div className="flex gap-3">
                  <User className="h-5 w-5 shrink-0 text-ink-light/60" />
                  <div>
                    <p className="text-xs font-bold tracking-wider text-ink-light uppercase">
                      Recipient
                    </p>
                    <p className="text-sm font-medium text-ink">
                      {(order as any).shipping_info?.recipient_name || "N/A"}
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Phone className="h-5 w-5 shrink-0 text-ink-light/60" />
                  <div>
                    <p className="text-xs font-bold tracking-wider text-ink-light uppercase">
                      Phone Number
                    </p>
                    <p className="text-sm font-medium text-ink">
                      {(order as any).shipping_info?.phone || "N/A"}
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <MapPin className="h-5 w-5 shrink-0 text-ink-light/60" />
                  <div>
                    <p className="text-xs font-bold tracking-wider text-ink-light uppercase">
                      Address
                    </p>
                    <p className="text-sm leading-relaxed font-medium text-ink">
                      {(order as any).shipping_info?.full_address},{" "}
                      {(order as any).shipping_info?.city}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Order Timeline */}
            <div className="overflow-hidden rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
              <h3 className="mb-4 border-b border-ink/5 pb-2 font-semibold text-ink">
                Order Timeline
              </h3>
              <div className="space-y-4">
                <div className="flex gap-3">
                  <Calendar className="h-5 w-5 shrink-0 text-ink-light/60" />
                  <div>
                    <p className="text-xs font-bold tracking-wider text-ink-light uppercase">
                      Placed On
                    </p>
                    <p className="text-sm font-medium text-ink">
                      {new Date((order as any).created_at).toLocaleString(
                        "en-US",
                        {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        },
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <CreditCard className="h-5 w-5 shrink-0 text-ink-light/60" />
                  <div>
                    <p className="text-xs font-bold tracking-wider text-ink-light uppercase">
                      Payment Method
                    </p>
                    <p className="text-sm font-medium text-ink uppercase">
                      {order.paymentMethod || "Credit Card / Payment Gateway"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper icon for error state
function AlertCircle(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}
