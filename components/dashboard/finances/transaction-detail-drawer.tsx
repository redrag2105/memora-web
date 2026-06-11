"use client";

import { memo, useRef, useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Copy, Mail, ExternalLink, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { Transaction, TransactionStatus } from "@/types/finance-types";
import { transactionStatusConfig, paymentMethodConfig } from "@/types/finance-types";
import { useDrawerAnimations } from "./use-finance-animations";
import { RefundModal } from "./refund-modal";

// ============================================================================
// FORMAT HELPERS
// ============================================================================
const formatVND = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
    Math.abs(value)
  );

const formatFullDate = (dateStr: string) =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(dateStr));

const formatTime = (dateStr: string) =>
  new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(dateStr));

// ============================================================================
// STATUS BADGE (Large)
// ============================================================================
function StatusBadgeLarge({ status }: { status: TransactionStatus }) {
  const config = transactionStatusConfig[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold",
        config.bgColor,
        config.color
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", config.dotColor)} />
      {config.label}
    </span>
  );
}

// ============================================================================
// TIMELINE COMPONENT
// ============================================================================
function TransactionTimeline({
  events,
}: {
  events: { event: string; timestamp: string; note?: string }[];
}) {
  return (
    <div className="drawer-timeline relative pl-6">
      {/* Vertical line */}
      <div className="absolute left-[9px] top-2 bottom-2 w-px bg-ink/[0.08]" />

      <div className="space-y-4">
        {events.map((ev, i) => (
          <div key={i} className="relative flex gap-3">
            {/* Dot */}
            <div
              className={cn(
                "timeline-dot absolute -left-6 top-1.5 h-[9px] w-[9px] rounded-full border-2",
                i === events.length - 1
                  ? "border-orchid-main bg-orchid-main"
                  : "border-ink/20 bg-white"
              )}
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-ink">{ev.event}</p>
              <p className="text-xs text-ink-light/50 mt-0.5">
                {formatFullDate(ev.timestamp)}
              </p>
              {ev.note && (
                <p className="text-xs text-ink-light/40 mt-1 italic">{ev.note}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// TRANSACTION DETAIL DRAWER
// ============================================================================
export interface TransactionDetailDrawerProps {
  transaction: Transaction | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRefundSuccess?: () => void;
}

export const TransactionDetailDrawer = memo(function TransactionDetailDrawer({
  transaction,
  open,
  onOpenChange,
  onRefundSuccess,
}: TransactionDetailDrawerProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const { animateDrawerIn } = useDrawerAnimations();
  const [refundOpen, setRefundOpen] = useState(false);

  // Animate content when drawer opens
  useEffect(() => {
    if (open && contentRef.current) {
      const timeout = setTimeout(() => {
        animateDrawerIn(contentRef.current);
      }, 150);
      return () => clearTimeout(timeout);
    }
  }, [open, animateDrawerIn, transaction]);

  const handleCopyId = useCallback(() => {
    if (!transaction) return;
    navigator.clipboard.writeText(transaction.transactionId);
    toast.success("Transaction ID copied!");
  }, [transaction]);

  if (!transaction) return null;

  const isRefundable = transaction.status === "SUCCESS" && transaction.amount > 0;
  const methodConfig = paymentMethodConfig[transaction.method];

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-md border-l border-ink/[0.04] bg-paper/98 backdrop-blur-xl p-0 flex flex-col"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Transaction Details</SheetTitle>
            <SheetDescription>
              View transaction details and timeline
            </SheetDescription>
          </SheetHeader>

          <ScrollArea className="flex-1" ref={contentRef}>
            <div className="p-6 space-y-6">
              {/* Header: Amount + Status */}
              <div className="drawer-section">
                <div className="flex items-start justify-between">
                  <div>
                    <p
                      className={cn(
                        "font-serif text-3xl font-bold tracking-tight",
                        transaction.status === "FAILED" || transaction.amount < 0
                          ? "text-red-600"
                          : "text-ink"
                      )}
                    >
                      {transaction.amount < 0 ? "-" : ""}
                      {formatVND(transaction.amount)}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <StatusBadgeLarge status={transaction.status} />
                    </div>
                  </div>
                </div>
              </div>

              <Separator className="bg-ink/[0.04]" />

              {/* Transaction Info */}
              <div className="drawer-section space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-light/50">
                  Transaction Info
                </h3>
                <div className="space-y-2">
                  <InfoRow label="Transaction ID">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-sm font-medium text-ink">
                        {transaction.transactionId}
                      </span>
                      <button
                        onClick={handleCopyId}
                        className="flex h-5 w-5 items-center justify-center rounded text-ink-light/30 hover:text-ink-light/60 hover:bg-ink/5 transition-colors"
                        title="Copy"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>
                  </InfoRow>
                  <InfoRow label="Order">
                    <button
                      type="button"
                      onClick={() =>
                        window.dispatchEvent(
                          new CustomEvent("open-order-modal", {
                            detail: { orderNumber: transaction.orderNumber, orderId: transaction.orderId },
                          })
                        )
                      }
                      className="text-sm font-semibold text-orchid-main hover:underline"
                      title={`Open order ${transaction.orderNumber}`}
                    >
                      {transaction.orderNumber}
                    </button>
                  </InfoRow>
                  <InfoRow label="Method">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 text-sm font-medium",
                        methodConfig.color
                      )}
                    >
                      <span className="text-[10px]">{methodConfig.icon}</span>
                      {methodConfig.label}
                    </span>
                  </InfoRow>
                  <InfoRow label="Date">
                    <span className="text-sm text-ink">
                      {formatFullDate(transaction.createdAt)}
                    </span>
                  </InfoRow>
                </div>
              </div>

              <Separator className="bg-ink/[0.04]" />

              {/* Customer Info */}
              <div className="drawer-section space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-light/50">
                  Customer
                </h3>
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    {transaction.customer.avatar && (
                      <AvatarImage
                        src={transaction.customer.avatar}
                        alt={transaction.customer.name}
                      />
                    )}
                    <AvatarFallback className="bg-orchid-main/6 text-sm font-semibold text-orchid-main/80">
                      {transaction.customer.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {transaction.customer.name}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-ink-light/50">
                      <Mail className="h-3 w-3" />
                      {transaction.customer.email}
                    </p>
                  </div>
                </div>
              </div>

              <Separator className="bg-ink/[0.04]" />

              {/* Timeline */}
              <div className="drawer-section space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-light/50">
                  Timeline
                </h3>
                <TransactionTimeline events={transaction.timeline} />
              </div>

              {/* Note */}
              {transaction.note && (
                <>
                  <Separator className="bg-ink/[0.04]" />
                  <div className="drawer-section space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-light/50">
                      Note
                    </h3>
                    <p className="text-sm text-ink-light/70 leading-relaxed">
                      {transaction.note}
                    </p>
                  </div>
                </>
              )}
            </div>
          </ScrollArea>

          {/* Action Footer */}
          {isRefundable && (
            <SheetFooter className="border-t border-ink/[0.04] p-4">
              <Button
                onClick={() => setRefundOpen(true)}
                variant="outline"
                className="w-full gap-2 rounded-xl border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <RotateCcw className="h-4 w-4" />
                Refund Transaction
              </Button>
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>

      {/* Refund Modal */}
      <RefundModal
        open={refundOpen}
        onOpenChange={setRefundOpen}
        transaction={transaction}
        onSuccess={() => {
          setRefundOpen(false);
          onRefundSuccess?.();
        }}
      />
    </>
  );
});

// ============================================================================
// INFO ROW HELPER
// ============================================================================
function InfoRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs font-medium text-ink-light/50">{label}</span>
      {children}
    </div>
  );
}
