"use client";

import { useState, useRef, useCallback, useLayoutEffect, useMemo, useEffect } from "react";
import { flushSync } from "react-dom";
import { gsap, useGSAP, Flip, ScrollTrigger } from "@/lib/gsap-setup";
import type { Customer, CustomerStatus, CustomerSortField, SortOrder } from "@/types/customer-types";
import { toast } from "sonner";
import { MOCK_CUSTOMERS } from "./mock-data";

export function useCustomers() {
  const containerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const [customers, setCustomers] = useState<Customer[]>(MOCK_CUSTOMERS);
  const [isLoading, setIsLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState<CustomerStatus | "all">("all");
  const [sortField, setSortField] = useState<CustomerSortField>("joinDate");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [detailCustomer, setDetailCustomer] = useState<Customer | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const matchesSearch = !searchQuery || 
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = status === "all" || c.status === status;
      return matchesSearch && matchesStatus;
    });
  }, [customers, searchQuery, status]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, status]);

  const sortedCustomers = useMemo(() => {
    return [...filteredCustomers].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "name":
          comparison = a.name.localeCompare(b.name);
          break;
        case "totalSpent":
          comparison = a.totalSpent - b.totalSpent;
          break;
        case "totalOrders":
          comparison = a.totalOrders - b.totalOrders;
          break;
        case "joinDate":
          comparison = new Date(a.joinDate).getTime() - new Date(b.joinDate).getTime();
          break;
        case "lastOrderDate":
          const dateA = a.lastOrderDate ? new Date(a.lastOrderDate).getTime() : 0;
          const dateB = b.lastOrderDate ? new Date(b.lastOrderDate).getTime() : 0;
          comparison = dateA - dateB;
          break;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });
  }, [filteredCustomers, sortField, sortOrder]);

  const paginatedCustomers = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedCustomers.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedCustomers, currentPage]);

  const totalPages = Math.ceil(sortedCustomers.length / itemsPerPage);

  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const flipTriggerRef = useRef<"sort" | "viewMode" | null>(null);
  const isAnimatingRef = useRef(false);

  useGSAP(() => {
    if (!headerRef.current) return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const filterElements = headerRef.current.querySelectorAll(".filter-element > *");
    gsap.fromTo(filterElements, 
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.3, ease: "power3.out", stagger: 0.05, delay: 0.15 }
    );
  }, { scope: headerRef, dependencies: [] });

  useGSAP(() => {
    if (!gridRef.current || isAnimatingRef.current) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      gsap.set(gridRef.current.querySelectorAll(".customer-card"), { autoAlpha: 1 });
      return;
    }

    const items = gridRef.current.querySelectorAll(".customer-card");
    items.forEach((item) => {
      if (!gsap.isTweening(item)) {
        gsap.set(item, { autoAlpha: 1 });
      }
    });

    ScrollTrigger.batch(".customer-card", {
      onEnter: (elements) => {
        gsap.fromTo(elements,
          { autoAlpha: 0, y: 20, scale: 0.98 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.35, ease: "power3.out", stagger: 0.04, force3D: true }
        );
      },
      once: true,
      start: "top 92%",
    });
    ScrollTrigger.refresh();
  }, { scope: gridRef, dependencies: [] });

  const handleSortChange = useCallback((field: CustomerSortField, order: SortOrder) => {
    if (!gridRef.current) return;
    if (field === sortField && order === sortOrder) return;
    if (isAnimatingRef.current) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setSortField(field);
      setSortOrder(order);
      return;
    }
    
    const items = gridRef.current.querySelectorAll("[data-flip-id]");
    if (items.length > 0) {
      items.forEach((item) => gsap.killTweensOf(item));

      flipStateRef.current = Flip.getState(items, { props: "opacity", simple: true });
      flipTriggerRef.current = "sort";
    }

    flushSync(() => {
      setSortField(field);
      setSortOrder(order);
    });
  }, [sortField, sortOrder]);

  useLayoutEffect(() => {
    if (!flipStateRef.current || !gridRef.current || flipTriggerRef.current !== "sort") return;
    
    const items = gridRef.current.querySelectorAll("[data-flip-id]");
    if (items.length === 0) {
      flipStateRef.current = null;
      flipTriggerRef.current = null;
      return;
    }

    isAnimatingRef.current = true;
    items.forEach((item) => gsap.killTweensOf(item));
    
    requestAnimationFrame(() => {
      if (!flipStateRef.current) return;

      Flip.from(flipStateRef.current, {
        targets: items,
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
    if (!gridRef.current || newMode === viewMode) return;
    if (isAnimatingRef.current) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setViewMode(newMode);
      return;
    }
    
    const items = gridRef.current.querySelectorAll("[data-flip-id]");
    if (items.length > 0) {
      items.forEach((item) => gsap.killTweensOf(item));

      flipStateRef.current = Flip.getState(items, { props: "opacity,borderRadius", simple: true });
      flipTriggerRef.current = "viewMode";
    }

    flushSync(() => {
      setViewMode(newMode);
    });
  }, [viewMode]);

  useLayoutEffect(() => {
    if (!flipStateRef.current || !gridRef.current || flipTriggerRef.current !== "viewMode") return;
    
    const items = gridRef.current.querySelectorAll("[data-flip-id]");
    if (items.length === 0) {
      flipStateRef.current = null;
      flipTriggerRef.current = null;
      return;
    }

    isAnimatingRef.current = true;

    items.forEach(item => {
      (item as HTMLElement).style.transition = "none";
    });

    requestAnimationFrame(() => {
      if (!flipStateRef.current) return;

      Flip.from(flipStateRef.current, {
        targets: items,
        duration: 0.35,
        ease: "power2.out",
        absolute: true,
        overwrite: true,
        onComplete: () => {
          items.forEach(item => { (item as HTMLElement).style.transition = ""; });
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

  const handleViewDetail = useCallback((customer: Customer) => {
    setDetailCustomer(customer);
    setIsDetailOpen(true);
  }, []);

  const handleStatusChange = useCallback((id: string, newStatus: CustomerStatus) => {
    setCustomers((prev) => prev.map(c => c.id === id ? { ...c, status: newStatus } : c));
    if (detailCustomer?.id === id) {
      setDetailCustomer(prev => prev ? { ...prev, status: newStatus } : null);
    }
    toast.success(`Customer updated`, {
      description: `Status changed to ${newStatus}.`,
    });
  }, [detailCustomer]);

  return {
    containerRef,
    headerRef,
    gridRef,
    isLoading,
    viewMode,
    searchQuery,
    setSearchQuery,
    status,
    setStatus,
    sortField,
    sortOrder,
    handleSortChange,
    selectedIds,
    handleSelect,
    detailCustomer,
    isDetailOpen,
    handleViewDetail,
    setIsDetailOpen,
    handleStatusChange,
    paginatedCustomers,
    currentPage,
    totalPages,
    setCurrentPage,
    sortedCustomers,
    handleViewModeChange,
  };
}
