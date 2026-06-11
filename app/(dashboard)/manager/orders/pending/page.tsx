"use client";

import { useState, useRef, useCallback, useLayoutEffect, useMemo } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";
import { DashboardShell } from "@/components/shared/dashboard/dashboard-shell";
import {
  OrderFilters,
  OrderRow,
  OrderRowSkeleton,
  OrderCard,
  OrderCardSkeleton,
  OrderBulkActionBar,
  OrderCancelModal,
} from "@/components/dashboard/orders";
import { Checkbox } from "@/components/ui/checkbox";
import { DashboardHeader } from "@/features/manager/components/dashboard-header";
import { gsap, useGSAP, Flip, ScrollTrigger } from "@/lib/gsap-setup";
import type {
  Order,
  OrderStatus,
  PaymentMethod,
  OrderSortField,
  SortOrder,
} from "@/types/order-types";
import { toast } from "sonner";
import { MOCK_ORDERS } from "../mock-data";

// ============================================================================
// MOCK USER
// ============================================================================
import { mockUser } from "@/components/shared/dashboard/mock-user";

// ============================================================================
// PENDING ORDERS PAGE COMPONENT
// ============================================================================
export default function PendingOrdersPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // State
  // Initialize orders with ALL orders, we will filter them in the memo
  const [orders, setOrders] = useState<Order[]>(MOCK_ORDERS);
  const [isLoading, setIsLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("list"); // Default to list for pending management
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState<OrderStatus | "all">("PENDING"); // Fixed status
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "all">(
    "all",
  );
  const [sortField, setSortField] = useState<OrderSortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc"); // Oldest first for pending typically
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);

  // Filter orders - Strict filter for "pending"
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchesSearch =
        !searchQuery ||
        o.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.customer.email.toLowerCase().includes(searchQuery.toLowerCase());

      // Strict pending check
      const isPending = o.status === "PENDING";

      const matchesPayment =
        paymentMethod === "all" || o.paymentMethod === paymentMethod;
      return matchesSearch && isPending && matchesPayment;
    });
  }, [orders, searchQuery, paymentMethod]);

  // Sort filtered orders
  const sortedOrders = useMemo(() => {
    return [...filteredOrders].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "orderNumber":
          comparison = a.orderNumber.localeCompare(b.orderNumber);
          break;
        case "total":
          comparison = a.total - b.total;
          break;
        case "customer":
          comparison = a.customer.name.localeCompare(b.customer.name);
          break;
        case "createdAt":
          comparison =
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });
  }, [filteredOrders, sortField, sortOrder]);

  // Select-all state
  const allSelected =
    sortedOrders.length > 0 && selectedIds.size === sortedOrders.length;
  const someSelected = selectedIds.size > 0 && !allSelected;

  // ========================================
  // ANIMATIONS
  // ========================================

  // Header entrance
  useGSAP(
    () => {
      if (!headerRef.current) return;
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (prefersReducedMotion) return;

      const filterElements = headerRef.current.querySelectorAll(
        ".filter-element > *",
      );
      gsap.fromTo(
        filterElements,
        { autoAlpha: 0, y: 10 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.3,
          ease: "power3.out",
          stagger: 0.05,
          delay: 0.15,
        },
      );
    },
    { scope: headerRef, dependencies: [] },
  );

  // Grid/List entrance
  useGSAP(
    () => {
      if (!gridRef.current || isAnimatingRef.current) return;
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (prefersReducedMotion) {
        gsap.set(gridRef.current.querySelectorAll(".order-card"), {
          autoAlpha: 1,
        });
        return;
      }

      const cards = gridRef.current.querySelectorAll(".order-card");
      gsap.set(cards, { autoAlpha: 1 }); // Reset for FLIP if needed

      ScrollTrigger.batch(".order-card", {
        onEnter: (elements) => {
          gsap.fromTo(
            elements,
            { autoAlpha: 0, y: 20, scale: 0.98 },
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.35,
              ease: "power3.out",
              stagger: 0.04,
              force3D: true,
            },
          );
        },
        once: true,
        start: "top 92%",
      });
      ScrollTrigger.refresh();
    },
    { scope: gridRef, dependencies: [] },
  );

  // ========================================
  // FLIP ANIMATIONS
  // ========================================
  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const flipTriggerRef = useRef<"sort" | "viewMode" | null>(null);
  const isAnimatingRef = useRef(false);

  const handleSortChange = useCallback(
    (field: OrderSortField, order: SortOrder) => {
      if (!gridRef.current) return;
      if (field === sortField && order === sortOrder) return;
      if (isAnimatingRef.current) return;

      const cards = gridRef.current.querySelectorAll("[data-flip-id]");
      if (cards.length > 0) {
        flipStateRef.current = Flip.getState(cards, {
          props: "opacity",
          simple: true,
        });
        flipTriggerRef.current = "sort";
      }
      flushSync(() => {
        setSortField(field);
        setSortOrder(order);
      });
    },
    [sortField, sortOrder],
  );

  useLayoutEffect(() => {
    if (
      !flipStateRef.current ||
      !gridRef.current ||
      flipTriggerRef.current !== "sort"
    )
      return;
    const cards = gridRef.current.querySelectorAll("[data-flip-id]");
    if (cards.length === 0) {
      flipStateRef.current = null;
      flipTriggerRef.current = null;
      return;
    }
    isAnimatingRef.current = true;
    cards.forEach((card) => gsap.killTweensOf(card));
    requestAnimationFrame(() => {
      if (!flipStateRef.current) return;
      Flip.from(flipStateRef.current, {
        targets: cards,
        duration: 0.4,
        ease: "power2.out",
        absolute: true,
        overwrite: true,
        onComplete: () => {
          isAnimatingRef.current = false;
        },
      });
      flipStateRef.current = null;
      flipTriggerRef.current = null;
    });
  }, [sortField, sortOrder]);

  const handleViewModeChange = useCallback(
    (newMode: "grid" | "list") => {
      if (!gridRef.current || newMode === viewMode) return;
      if (isAnimatingRef.current) return;

      const cards = gridRef.current.querySelectorAll("[data-flip-id]");
      if (cards.length > 0) {
        flipStateRef.current = Flip.getState(cards, {
          props: "opacity,borderRadius",
          simple: true,
        });
        flipTriggerRef.current = "viewMode";
      }
      flushSync(() => {
        setViewMode(newMode);
      });
    },
    [viewMode],
  );

  useLayoutEffect(() => {
    if (
      !flipStateRef.current ||
      !gridRef.current ||
      flipTriggerRef.current !== "viewMode"
    )
      return;
    const cards = gridRef.current.querySelectorAll("[data-flip-id]");
    if (cards.length === 0) {
      flipStateRef.current = null;
      flipTriggerRef.current = null;
      return;
    }
    isAnimatingRef.current = true;
    cards.forEach((card) => {
      gsap.killTweensOf(card);
      (card as HTMLElement).style.transition = "none";
    });
    requestAnimationFrame(() => {
      if (!flipStateRef.current) return;
      Flip.from(flipStateRef.current, {
        targets: cards,
        duration: 0.35,
        ease: "power2.out",
        absolute: true,
        overwrite: true,
        onComplete: () => {
          cards.forEach((card) => {
            (card as HTMLElement).style.transition = "";
          });
          isAnimatingRef.current = false;
        },
      });
      flipStateRef.current = null;
      flipTriggerRef.current = null;
    });
  }, [viewMode]);

  // ========================================
  // HANDLERS
  // ========================================

  const handleSelect = useCallback((id: string, selected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (selected) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(() => {
    if (allSelected || someSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(sortedOrders.map((o) => o.id)));
    }
  }, [allSelected, someSelected, sortedOrders]);

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const handleViewDetail = useCallback((order: Order) => {
    setDetailOrder(order);
    setIsDetailOpen(true);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setIsDetailOpen(false);
    setTimeout(() => setDetailOrder(null), 300);
  }, []);

  const handleStatusChange = useCallback(
    (orderId: string, newStatus: OrderStatus) => {
      const now = new Date().toISOString();
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id === orderId) {
            return {
              ...o,
              status: newStatus,
              updatedAt: now,
              statusHistory: [
                ...(o.statusHistory || []),
                { status: newStatus, timestamp: now },
              ],
            };
          }
          return o;
        }),
      );

      // If status changed away from pending, it will disappear from this view
      if (newStatus !== "PENDING") {
        toast.success(`Order Processed`, {
          description: `Order moved to ${newStatus}.`,
        });
        if (detailOrder?.id === orderId) {
          setIsDetailOpen(false);
          setDetailOrder(null);
        }
      } else {
        toast.success(`Order updated`, {
          description: `Status changed to ${newStatus}.`,
        });
      }
    },
    [detailOrder],
  );

  const handleBulkStatusChange = useCallback(
    (newStatus: OrderStatus) => {
      const now = new Date().toISOString();
      const count = selectedIds.size;
      setOrders((prev) =>
        prev.map((o) =>
          selectedIds.has(o.id)
            ? {
                ...o,
                status: newStatus,
                updatedAt: now,
                statusHistory: [
                  ...(o.statusHistory || []),
                  { status: newStatus, timestamp: now },
                ],
              }
            : o,
        ),
      );
      setSelectedIds(new Set());

      toast.success(`Bulk update successful`, {
        description: `Moved ${count} orders to ${newStatus}.`,
        icon: <span className="font-bold text-orchid-main">✨</span>,
      });
    },
    [selectedIds],
  );

  const handleInitiateCancel = useCallback(() => {
    setIsDetailOpen(false);
    setTimeout(() => {
      setIsCancelConfirmOpen(true);
    }, 250);
  }, []);

  const handleBackFromCancel = useCallback(() => {
    setIsCancelConfirmOpen(false);
    setTimeout(() => {
      setIsDetailOpen(true);
    }, 250);
  }, []);

  const handleConfirmCancel = useCallback(
    async (orderId: string, reason: string) => {
      handleStatusChange(orderId, "CANCELLED");
      setIsCancelConfirmOpen(false);
      setIsDetailOpen(false);
      setDetailOrder(null);
    },
    [handleStatusChange],
  );

  const handleExport = useCallback(() => {
    console.log("Export pending orders:", sortedOrders.length);
  }, [sortedOrders]);

  return (
    <DashboardShell user={mockUser}>
      <div ref={containerRef} className="min-h-screen pb-24">
        {/* Header & Filters */}
        <div ref={headerRef} className="mb-8 space-y-6">
          <DashboardHeader
            title="Pending Orders"
            subtitle="Review and process new incoming orders."
          />
          <OrderFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            status={status}
            onStatusChange={() => {}} // Disabled
            hideStatusFilter={true} // Hide status dropdown
            paymentMethod={paymentMethod}
            onPaymentMethodChange={setPaymentMethod}
            sortField={sortField}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
            viewMode={viewMode}
            onViewModeChange={handleViewModeChange}
            onExport={handleExport}
          />
        </div>

        {/* Orders Count */}
        <div className="mb-6 flex items-center justify-between">
          <p className="text-sm text-slate-500">
            Showing{" "}
            <span className="font-semibold text-ink">
              {sortedOrders.length}
            </span>{" "}
            pending orders
          </p>
        </div>

        {/* Order Grid/List */}
        <div ref={gridRef}>
          {isLoading ? (
            <div
              className={cn(
                viewMode === "grid"
                  ? "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                  : "space-y-2",
              )}
            >
              {Array.from({ length: 8 }).map((_, i) =>
                viewMode === "grid" ? (
                  <OrderCardSkeleton key={i} />
                ) : (
                  <OrderRowSkeleton key={i} />
                ),
              )}
            </div>
          ) : sortedOrders.length === 0 ? (
            <div className="empty-state flex flex-col items-center justify-center py-24">
              <div className="mb-4 rounded-xl bg-paper p-6 ring-1 ring-foreground/10">
                <svg
                  className="h-14 w-14 text-slate-300"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="mb-1 text-lg font-semibold text-ink">
                No pending orders
              </h3>
              <p className="max-w-sm text-center text-sm text-slate-500">
                All caught up! There are no orders waiting for processing.
              </p>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {sortedOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  isSelected={selectedIds.has(order.id)}
                  onSelect={handleSelect}
                  onViewDetail={handleViewDetail}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-1">
              {/* List Header */}
              <div className="flex items-center gap-4 rounded-xl bg-muted/50 px-4 py-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                <Checkbox
                  checked={
                    allSelected ? true : someSelected ? "indeterminate" : false
                  }
                  onCheckedChange={handleSelectAll}
                  className="h-4.5 w-4.5 border-2 data-[state=checked]:border-orchid-main data-[state=checked]:bg-orchid-main data-[state=indeterminate]:border-orchid-main data-[state=indeterminate]:bg-orchid-main"
                />
                <div className="w-32 shrink-0">Order</div>
                <div className="flex-1">Customer</div>
                <div className="w-28 shrink-0">Status</div>
                <div className="w-24 shrink-0">Payment</div>
                <div className="w-14 shrink-0 text-center">Items</div>
                <div className="w-24 shrink-0 text-right">Total</div>
                <div className="w-7" />
              </div>
              {/* Order Rows */}
              {sortedOrders.map((order) => (
                <OrderRow
                  key={order.id}
                  order={order}
                  isSelected={selectedIds.has(order.id)}
                  onSelect={handleSelect}
                  onViewDetail={handleViewDetail}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </div>
          )}
        </div>

        {/* Bulk Action Bar */}
        <OrderBulkActionBar
          selectedCount={isDetailOpen ? 0 : selectedIds.size}
          onClearSelection={handleClearSelection}
          onBulkStatusChange={handleBulkStatusChange}
        />

        {/* Order Cancel Confirmation Modal */}
        <OrderCancelModal
          isOpen={isCancelConfirmOpen}
          orderId={detailOrder?.id || null}
          onClose={() => setIsCancelConfirmOpen(false)}
          onConfirm={handleConfirmCancel}
          onBack={handleBackFromCancel}
        />
      </div>
    </DashboardShell>
  );
}


