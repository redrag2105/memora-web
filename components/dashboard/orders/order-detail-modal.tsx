"use client";

import { memo, useRef, useMemo, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Package,
  Truck,
  MapPin,
  CreditCard,
  Ban,
  Loader2,
  ChevronDown,
  CheckCircle2,
  Clock,
  ShoppingBag,
  RotateCcw,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import type { Order, OrderStatus, StatusHistoryEntry } from "@/types/order-types";
import { orderStatusConfig, paymentMethodConfig, paymentStatusConfig } from "@/types/order-types";
import { useOrderDetailModal } from "./use-order-animations";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// ============================================================================
// HELPERS
// ============================================================================
const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);

const formatDate = (dateStr: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(dateStr));

const formatTooltipDate = (dateStr: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(dateStr));

// ============================================================================
// STATUS TRANSITION CONFIG
// ============================================================================
const STATUS_TRANSITIONS: Partial<Record<OrderStatus, { label: string; next: OrderStatus; icon: typeof Package }[]>> = {
  PENDING: [
    { label: "Ship Order", next: "SHIPPING", icon: Truck },
  ],
  PAID: [
    { label: "Ship Order", next: "SHIPPING", icon: Truck },
  ],
  SHIPPING: [
    { label: "Mark Completed", next: "COMPLETED", icon: CheckCircle2 },
  ],
};

// ============================================================================
// TIMELINE COMPONENT - With Radix Tooltip on each node
// ============================================================================
const TIMELINE_STEPS = [
  { id: "PENDING" as const, label: "Created", icon: ShoppingBag },
  { id: "PAID" as const, label: "Paid", icon: CreditCard },
  { id: "SHIPPING" as const, label: "Shipping", icon: Truck },
  { id: "COMPLETED" as const, label: "Completed", icon: CheckCircle2 },
];

function OrderTimeline({
  status,
  statusHistory,
}: {
  status: OrderStatus;
  statusHistory?: StatusHistoryEntry[];
}) {
  const timelineRef = useRef<HTMLDivElement>(null);

  // Build a map: stepId -> timestamp from history
  const historyMap = useMemo(() => {
    const map = new Map<string, StatusHistoryEntry>();
    if (statusHistory) {
      for (const entry of statusHistory) {
        map.set(entry.status, entry);
      }
    }
    return map;
  }, [statusHistory]);

  // Map status to step index
  const currentStepIndex = useMemo(() => {
    if (status === "CANCELLED") return -1;
    if (status === "COMPLETED") return 3;
    const index = TIMELINE_STEPS.findIndex((s) => s.id === status);
    return index >= 0 ? index : 0;
  }, [status]);

  useGSAP(() => {
    if (!timelineRef.current) return;

    const ctx = gsap.context(() => {
      const line = timelineRef.current?.querySelector(".timeline-progress-line");
      const dots = timelineRef.current?.querySelectorAll(".timeline-dot");

      if (line) {
        gsap.to(line, {
          width: `${(currentStepIndex / (TIMELINE_STEPS.length - 1)) * 100}%`,
          duration: 1,
          ease: "power3.inOut",
        });
      }

      if (dots && dots.length > 0) {
        gsap.fromTo(
          dots,
          { scale: 0.8, opacity: 0.5 },
          { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(1.7)", stagger: 0.1 }
        );
      }
    }, timelineRef);

    return () => ctx.revert();
  }, { scope: timelineRef, dependencies: [currentStepIndex] });

  if (status === "CANCELLED") {
    const entry = historyMap.get(status);
    return (
      <div className="w-full py-6 px-8 bg-red-50/50 border-b border-red-100 flex items-center justify-center gap-2 text-red-600">
        <Ban className="h-5 w-5" />
        <span className="font-medium">
          Order Cancelled
        </span>
        {entry && (
          <span className="text-xs text-red-400 ml-2">
            — {formatTooltipDate(entry.timestamp)}
          </span>
        )}
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={100}>
      <div ref={timelineRef} className="w-full py-12 px-14 border-b border-slate-100 bg-slate-50/30">
        <div className="relative flex items-center justify-between">
          {/* Background Line - spans from first dot to last dot */}
          <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-0.5 bg-slate-200" />

          {/* Progress Line - animates based on current step */}
          <div 
            className="absolute left-0 top-1/2 -translate-y-1/2 h-0.5 bg-orchid-main origin-left timeline-progress-line"
            style={{ width: "0%" }} // Controlled by GSAP
          />

          {TIMELINE_STEPS.map((step, index) => {
            const isCompleted = index <= currentStepIndex;
            const isCurrent = index === currentStepIndex;
            const entry = historyMap.get(step.id);
            const StepIcon = step.icon;

            const dot = (
              <div
                className={cn(
                  "timeline-dot flex items-center justify-center rounded-full border-2 transition-all duration-500 relative z-10",
                  isCompleted
                    ? "bg-orchid-main border-orchid-main h-8 w-8"
                    : "bg-white border-slate-300 h-6 w-6",
                  isCurrent && "ring-4 ring-orchid-main/20 scale-110",
                  entry && "cursor-pointer"
                )}
              >
                {isCompleted ? (
                  <StepIcon className="h-4 w-4 text-white" strokeWidth={2.5} />
                ) : (
                  <div className="h-1.5 w-1.5 rounded-full bg-slate-200" />
                )}
              </div>
            );

            return (
              <div key={step.id} className="relative flex flex-col items-center">
                {entry ? (
                  <Tooltip>
                    <TooltipTrigger asChild>{dot}</TooltipTrigger>
                    <TooltipContent
                      side="top"
                      sideOffset={8}
                      className="rounded-lg px-3 py-2 text-xs"
                    >
                      <p className="font-semibold">{orderStatusConfig[step.id].label}</p>
                      <p className="text-foreground/70 mt-0.5">
                        Updated at: {formatTooltipDate(entry.timestamp)}
                      </p>
                      {entry.note && (
                        <p className="text-foreground/50 mt-0.5 italic">{entry.note}</p>
                      )}
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  dot
                )}

                <span
                  className={cn(
                    "text-[10px] font-bold uppercase tracking-wider absolute -bottom-8 whitespace-nowrap transition-colors duration-500",
                    isCompleted ? "text-orchid-deep" : "text-slate-400"
                  )}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </TooltipProvider>
  );
}

// ============================================================================
// ORDER DETAIL MODAL
// ============================================================================
interface OrderDetailModalProps {
  isOpen: boolean;
  order: Order | null;
  onClose: () => void;
  onStatusChange?: (orderId: string, status: OrderStatus) => void;
  onInitiateCancel?: () => void;
}

export const OrderDetailModal = memo(function OrderDetailModal({
  isOpen,
  order,
  onClose,
  onStatusChange,
  onInitiateCancel,
}: OrderDetailModalProps & { onInitiateCancel?: () => void }) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  // Entrance/Exit animation
  useGSAP(() => {
    if (isOpen && order && contentRef.current) {
      gsap.fromTo(
        contentRef.current,
        { opacity: 0, scale: 0.95, y: 10 },
        { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: "power3.out" }
      );
    }
  }, { scope: contentRef, dependencies: [isOpen, !!order] });

  const handleInitiateCancel = useCallback(() => {
    if (!contentRef.current || !onInitiateCancel) return;

    // Out animation before handoff
    gsap.to(contentRef.current, {
      opacity: 0,
      scale: 0.95,
      y: -10,
      duration: 0.3,
      ease: "power2.inOut",
      onComplete: () => {
        onInitiateCancel();
      }
    });
  }, [onInitiateCancel]);

  const availableTransitions = order ? STATUS_TRANSITIONS[order.status] ?? [] : [];

  const handleStatusAction = useCallback(async (nextStatus: OrderStatus) => {
    if (!order || !onStatusChange || isProcessingAction) return;
    setIsProcessingAction(true);

    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 800));

    onStatusChange(order.id, nextStatus);
    setIsProcessingAction(false);
  }, [order, onStatusChange, isProcessingAction]);

  if (!order) return null;

  const statusConfig = orderStatusConfig[order.status] ?? orderStatusConfig.PENDING;
  const payMethodConfig = paymentMethodConfig[order.paymentMethod] ?? paymentMethodConfig.COD;
  const payStatusConfig = paymentStatusConfig[order.paymentStatus] ?? paymentStatusConfig.pending;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-4xl rounded-xl bg-paper shadow-[0_4px_20px_-2px_rgba(20,40,29,0.05)]
          border border-slate-200/50 p-0 overflow-hidden outline-none"
      >
        <DialogTitle className="sr-only">Order {order.orderNumber}</DialogTitle>
        <DialogDescription className="sr-only">
          Order details for {order.orderNumber}
        </DialogDescription>

        <div ref={contentRef} className="flex flex-col h-full max-h-[85vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-8 py-6 border-b border-foreground/10 bg-muted/50">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h2 className="order-modal-title text-2xl font-bold text-ink tracking-tight">
                    {order.orderNumber}
                </h2>
                <span
                    className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide",
                    statusConfig.bgColor,
                    statusConfig.color
                    )}
                >
                    {statusConfig.label}
                </span>
              </div>
              <p className="text-sm text-slate-500 font-medium">
                Placed on {formatDate(order.createdAt)}
              </p>
            </div>
          </div>

          {/* Timeline */}
          <OrderTimeline status={order.status} statusHistory={order.statusHistory} />

          {/* Content Scrollable */}
          <div 
            className="flex-1 overflow-y-auto px-8 py-6 space-y-8 custom-scrollbar"
          >
            
            {/* Customer & Payment Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <CreditCard className="h-4 w-4" /> Payment Details
                </h3>
                <div className="bg-slate-50/60 rounded-xl p-4 border border-slate-100/50 space-y-3">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500">Method</span>
                    <span className="font-medium text-ink flex items-center gap-2">
                        {payMethodConfig.label}
                    </span>
                  </div>
                  <Separator className="bg-slate-200/50" />
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500">Payment Status</span>
                    <button
                      type="button"
                      onClick={() =>
                        window.dispatchEvent(
                          new CustomEvent("open-transaction-for-order", {
                            detail: { orderId: order.id, orderNumber: order.orderNumber },
                          })
                        )
                      }
                      className={cn(
                        "rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wide hover:underline",
                        payStatusConfig.bgColor,
                        payStatusConfig.color
                      )}
                      title={`Open transaction for ${order.orderNumber}`}
                    >
                      {payStatusConfig.label}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <MapPin className="h-4 w-4" /> Shipping Details
                </h3>
                <div className="bg-slate-50/60 rounded-xl p-4 border border-slate-100/50 text-sm text-slate-600 leading-relaxed">
                  <p className="font-bold text-ink mb-1">{order.customer.name}</p>
                  <p className=" text-ink mb-1">{order.customer.email}</p>
                  <p>{order.shippingAddress.line1}</p>
                  {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
                  <p>
                    {order.shippingAddress.state}, {order.shippingAddress.city}{" "}
                    {order.shippingAddress.zip}
                  </p>
                </div>
              </div>
            </div>

            {/* Order Items */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <Package className="h-4 w-4" /> Items Ordered
              </h3>
              <div className="rounded-xl border border-input overflow-hidden bg-transparent">
                <table className="w-full">
                  <thead className="bg-slate-50/80 border-b border-slate-100">
                    <tr>
                      <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400">Product</th>
                      <th className="px-5 py-3 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">Qty</th>
                      <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {order.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/30 transition-colors">
                        <td className="px-5 py-3.5">
                          <p className="text-sm font-semibold text-ink">{item.productName}</p>
                          <p className="text-xs text-slate-400 font-mono mt-0.5">{item.sku}</p>
                        </td>
                        <td className="px-5 py-3.5 text-center text-sm font-medium text-slate-600">
                          {item.quantity}
                        </td>
                        <td className="px-5 py-3.5 text-right text-sm font-bold text-ink tabular-nums">
                          {formatCurrency(item.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="bg-slate-50/50 p-4 border-t border-slate-100">
                    <div className="flex flex-col gap-2 ml-auto w-full md:w-1/2">
                        <div className="flex justify-between text-sm text-slate-500">
                            <span>Subtotal</span>
                            <span>{formatCurrency(order.subtotal)}</span>
                        </div>
                        <div className="flex justify-between text-sm text-slate-500">
                            <span>Shipping</span>
                            <span>{formatCurrency(order.shipping)}</span>
                        </div>
                        <Separator className="bg-slate-200/50 my-1" />
                        <div className="flex justify-between text-base font-bold text-ink">
                            <span>Total</span>
                            <span>{formatCurrency(order.total)}</span>
                        </div>
                    </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-6 border-t border-slate-100 bg-slate-50/30">
            <div className="flex justify-between items-center w-full gap-4">
              {order.status !== "CANCELLED" && order.status !== "COMPLETED" && (
                <Button 
                  variant="outline" 
                  className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 hover:border-red-300 rounded-xl"
                  onClick={handleInitiateCancel}
                  disabled={isProcessingAction}
                >
                  Cancel Order
                </Button>
              )}

              {availableTransitions.length > 0 ? (
                (() => {
                  const transition = availableTransitions[0];
                  const Icon = transition.icon;
                  return (
                    <Button
                      onClick={() => handleStatusAction(transition.next)}
                      disabled={isProcessingAction}
                      className="ml-auto bg-orchid-main hover:bg-orchid-deep text-white shadow-lg shadow-orchid-main/20 gap-2 min-w-40 rounded-xl"
                    >
                      {isProcessingAction ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <Icon className="h-4 w-4" strokeWidth={2} />
                          {transition.label}
                        </>
                      )}
                    </Button>
                  );
                })()
              ) : (
                <div className="ml-auto text-sm text-slate-400 font-medium italic">
                  No further actions available
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
});

