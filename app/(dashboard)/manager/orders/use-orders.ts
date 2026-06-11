"use client";

import { useState, useRef, useCallback, useLayoutEffect, useMemo, useEffect } from "react";
import { flushSync } from "react-dom";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { gsap, useGSAP, Flip, ScrollTrigger } from "@/lib/gsap-setup";
import type { Order, OrderStatus, PaymentMethod, OrderSortField, SortOrder } from "@/types/order-types";
import { toast } from "sonner";
import { useAction } from "next-safe-action/hooks";
import { getOrdersAction, updateOrderStatusAction, bulkUpdateOrderStatusAction } from "@/server/actions/order-actions";

const normalizeOrderStatus = (status?: string): OrderStatus => {
  switch ((status || "").toUpperCase()) {
    case "PENDING":
      return "PENDING";
    case "PAID":
    case "PROCESSING":
      return "PAID";
    case "SHIPPING":
    case "SHIPPED":
      return "SHIPPING";
    case "COMPLETED":
    case "DELIVERED":
      return "COMPLETED";
    case "CANCELLED":
      return "CANCELLED";
    default:
      return "PENDING";
  }
};

const normalizePaymentMethod = (paymentMethod?: string): PaymentMethod => {
  switch ((paymentMethod || "").toUpperCase()) {
    case "PAYOS":
      return "PAYOS";
    case "COD":
      return "COD";
    default:
      return "PAYOS";
  }
};

const normalizePaymentStatus = (paymentStatus?: string, orderStatus?: string): Order["paymentStatus"] => {
  switch ((paymentStatus || "").toUpperCase()) {
    case "SUCCESS":
    case "PAID":
      return "paid";
    case "PENDING":
      return "pending";
    case "FAILED":
      return "failed";
    case "REFUNDED":
      return "refunded";
    default:
      return (orderStatus || "").toUpperCase() === "PENDING" ? "pending" : "paid";
  }
};

export function useOrders() {
  const containerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const statusParam = (searchParams.get("status") as OrderStatus | "all") || "all";

  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const { execute: fetchOrders } = useAction(getOrdersAction, {
    onSuccess: (res) => {
      if (res.data?.success) {
        const responseData = res.data.data as Record<string, any> | any[];
        const rawOrders = Array.isArray(responseData) ? responseData : (responseData?.data || []);
        
        if (Array.isArray(rawOrders)) {
            // Map backend structure to frontend Order type
            const mappedOrders: Order[] = rawOrders.map((ro: any) => ({
                id: ro.id,
            orderNumber: ro.order_code || ro.id.substring(0, 8).toUpperCase(),
                customer: {
              id: ro.user_id || ro.customer_id,
                    name: ro.users?.full_name || "Unknown",
                    email: ro.users?.email || "unknown@email.com",
                },
                items: (ro.order_items || []).map((item: any) => ({
                    id: item.id,
                    productId: item.product_id,
              productName: item.product_name_snapshot || item.product_name || "Unknown product",
              sku: item.sku || item.product_sku_snapshot || item.product_id?.slice(0, 8)?.toUpperCase() || "N/A",
                    quantity: item.quantity,
                    unitPrice: Number(item.unit_price || 0),
                    total: Number(item.total_price || 0)
                })),
                subtotal: Number(ro.total_amount || 0),
                tax: 0,
                shipping: 0,
                discount: 0,
                total: Number(ro.total_amount || 0),
                status: normalizeOrderStatus(ro.status),
                  paymentMethod: normalizePaymentMethod(ro.payment_method || ro.transactions?.[0]?.method || "PAYOS"),
                  paymentStatus: normalizePaymentStatus(ro.payment_status || ro.transaction_status || ro.transactions?.[0]?.status, ro.status),
                shippingAddress: {
                    line1: ro.shipping_info?.street || "",
                    city: ro.shipping_info?.city || "",
                    state: ro.shipping_info?.ward || "",
                    zip: "",
                    country: "Vietnam"
                },
                createdAt: ro.created_at || new Date().toISOString(),
                updatedAt: ro.updated_at || new Date().toISOString(),
                statusHistory: [{ status: normalizeOrderStatus(ro.status), timestamp: ro.created_at || new Date().toISOString() }]
            }));
            setOrders(mappedOrders);
        }
      }
      setIsLoading(false);
    },
    onError: (error) => {
      toast.error("Failed to load orders");
      console.error(error);
      setIsLoading(false);
    }
  });

  useEffect(() => {
    fetchOrders(undefined);
  }, [fetchOrders]);
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState<OrderStatus | "all">(statusParam);

  useLayoutEffect(() => {
    setStatus(statusParam);
  }, [statusParam]);

  const handleStatusFilterChange = useCallback((newStatus: OrderStatus | "all") => {
    setStatus(newStatus);
    const params = new URLSearchParams(searchParams.toString());
    if (newStatus === "all") {
      params.delete("status");
    } else {
      params.set("status", newStatus);
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [searchParams, router, pathname]);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "all">("all");
  const [sortField, setSortField] = useState<OrderSortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchesSearch = !searchQuery || 
        o.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.customer.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = status === "all" || o.status === status;
      const matchesPayment = paymentMethod === "all" || o.paymentMethod === paymentMethod;
      return matchesSearch && matchesStatus && matchesPayment;
    });
  }, [orders, searchQuery, status, paymentMethod]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, status, paymentMethod]);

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
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });
  }, [filteredOrders, sortField, sortOrder]);

  const paginatedOrders = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedOrders.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedOrders, currentPage]);

  const totalPages = Math.ceil(sortedOrders.length / itemsPerPage);

  const pendingCount = useMemo(() => 
    sortedOrders.filter((o) => o.status === "PENDING").length,
    [sortedOrders]
  );

  const allSelected = sortedOrders.length > 0 && selectedIds.size === sortedOrders.length;
  const someSelected = selectedIds.size > 0 && !allSelected;

  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const flipTriggerRef = useRef<"sort" | "viewMode" | null>(null);
  const isAnimatingRef = useRef(false);

  useGSAP(() => {
    if (!headerRef.current) return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;
    const filterElements = headerRef.current.querySelectorAll(".filter-element > *");
    gsap.fromTo(
      filterElements,
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.3, ease: "power3.out", stagger: 0.05, delay: 0.15 }
    );
  }, { scope: headerRef, dependencies: [] });

  useGSAP(() => {
    if (!gridRef.current || isAnimatingRef.current) return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      gsap.set(gridRef.current.querySelectorAll(".order-card"), { autoAlpha: 1 });
      return;
    }
    const cards = gridRef.current.querySelectorAll(".order-card");
    cards.forEach((card) => {
      if (!gsap.isTweening(card)) {
        gsap.set(card, { autoAlpha: 1 });
      }
    });
    ScrollTrigger.batch(".order-card", {
      onEnter: (elements) => {
        gsap.fromTo(
          elements,
          { autoAlpha: 0, y: 20, scale: 0.98 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.35, ease: "power3.out", stagger: 0.04, force3D: true }
        );
      },
      once: true,
      start: "top 92%",
    });
    ScrollTrigger.refresh();
  }, { scope: gridRef, dependencies: [] });

  const handleSortChange = useCallback((field: OrderSortField, order: SortOrder) => {
    if (!gridRef.current || (field === sortField && order === sortOrder) || isAnimatingRef.current) return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setSortField(field);
      setSortOrder(order);
      return;
    }
    const cards = gridRef.current.querySelectorAll("[data-flip-id]");
    if (cards.length > 0) {
      cards.forEach((card) => gsap.killTweensOf(card));
      flipStateRef.current = Flip.getState(cards, { props: "opacity", simple: true });
      flipTriggerRef.current = "sort";
    }
    flushSync(() => {
      setSortField(field);
      setSortOrder(order);
    });
  }, [sortField, sortOrder]);

  useLayoutEffect(() => {
    if (!flipStateRef.current || !gridRef.current || flipTriggerRef.current !== "sort") return;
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

  const handleViewModeChange = useCallback((newMode: "grid" | "list") => {
    if (!gridRef.current || newMode === viewMode || isAnimatingRef.current) return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setViewMode(newMode);
      return;
    }
    const cards = gridRef.current.querySelectorAll("[data-flip-id]");
    if (cards.length > 0) {
      cards.forEach((card) => gsap.killTweensOf(card));
      flipStateRef.current = Flip.getState(cards, { props: "opacity,borderRadius", simple: true });
      flipTriggerRef.current = "viewMode";
    }
    flushSync(() => {
      setViewMode(newMode);
    });
  }, [viewMode]);

  useLayoutEffect(() => {
    if (!flipStateRef.current || !gridRef.current || flipTriggerRef.current !== "viewMode") return;
    const cards = gridRef.current.querySelectorAll("[data-flip-id]");
    if (cards.length === 0) {
      flipStateRef.current = null;
      flipTriggerRef.current = null;
      return;
    }
    isAnimatingRef.current = true;
    cards.forEach((card) => {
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

  const { execute: updateOrderStatus } = useAction(updateOrderStatusAction, {
    onSuccess: (res) => {
      if (res.data?.success) {
        // Silently succeeds, optimistic update already handled
      }
    },
    onError: (error) => {
      toast.error("Failed to update order status");
      console.error(error);
      // Ideally revert the optimistic update here if needed
    }
  });

  const handleStatusChange = useCallback((orderId: string, newStatus: OrderStatus) => {
    const now = new Date().toISOString();
    
    // Optimistic Update
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id === orderId) {
          const updatedOrder = {
            ...o,
            status: newStatus,
            updatedAt: now,
            statusHistory: [...(o.statusHistory || []), { status: newStatus, timestamp: now }],
          };
          if (detailOrder?.id === orderId) {
            setDetailOrder(updatedOrder);
          }
          return updatedOrder;
        }
        return o;
      })
    );
    
    // Server Call
    updateOrderStatus({ id: orderId, status: newStatus });
    
    toast.success(`Order updated`, { description: `Status changed to ${newStatus}.` });
  }, [detailOrder, updateOrderStatus]);

  const handleConfirmCancel = useCallback(async (orderId: string, reason: string) => {
    console.log(`Cancelling order ${orderId}: ${reason}`);
    handleStatusChange(orderId, "CANCELLED");
    setIsCancelConfirmOpen(false);
    setIsDetailOpen(false);
    setDetailOrder(null);
  }, [handleStatusChange]);

  const { execute: bulkUpdateStatus } = useAction(bulkUpdateOrderStatusAction, {
    onSuccess: (res) => {
      if (res.data?.success) {
        // Silently succeeds
      }
    },
    onError: (error) => {
      toast.error("Failed to bulk update orders");
      console.error(error);
    }
  });

  const handleBulkStatusChange = useCallback((newStatus: OrderStatus) => {
    const now = new Date().toISOString();
    const count = selectedIds.size;
    const idsToUpdate = Array.from(selectedIds);
    
    // Optimistic Update
    setOrders((prev) =>
      prev.map((o) =>
        selectedIds.has(o.id)
          ? {
              ...o,
              status: newStatus,
              updatedAt: now,
              statusHistory: [...(o.statusHistory || []), { status: newStatus, timestamp: now }],
            }
          : o
      )
    );
    
    // Server Call
    bulkUpdateStatus({ orderIds: idsToUpdate, status: newStatus });
    
    setSelectedIds(new Set());
    toast.success(`Bulk update successful`, {
      description: `Updated ${count} orders to ${newStatus}.`,
      icon: "✨",
    });
  }, [selectedIds, setOrders, bulkUpdateStatus]);

  const handleExport = useCallback(() => {
    console.log("Export orders:", sortedOrders.length);
  }, [sortedOrders]);

  return {
    containerRef,
    headerRef,
    gridRef,
    isLoading,
    viewMode,
    searchQuery,
    setSearchQuery,
    status,
    handleStatusFilterChange,
    paymentMethod,
    setPaymentMethod,
    sortField,
    sortOrder,
    handleSortChange,
    selectedIds,
    allSelected,
    someSelected,
    handleSelect,
    handleSelectAll,
    handleClearSelection,
    detailOrder,
    isDetailOpen,
    handleViewDetail,
    handleCloseDetail,
    handleStatusChange,
    isCancelConfirmOpen,
    setIsCancelConfirmOpen,
    handleInitiateCancel,
    handleBackFromCancel,
    handleConfirmCancel,
    paginatedOrders,
    currentPage,
    totalPages,
    setCurrentPage,
    sortedOrders,
    pendingCount,
    handleViewModeChange,
    handleExport,
    handleBulkStatusChange
  };
}
