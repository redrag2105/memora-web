"use client";

import { useState, useRef, useCallback, useLayoutEffect, useMemo, useEffect } from "react";
import { flushSync } from "react-dom";
import { gsap, useGSAP, Flip, ScrollTrigger } from "@/lib/gsap-setup";
import type { LicenseKey, LicenseStatus, LicenseSortField } from "@/types/license-types";
import { toast } from "sonner";
import { MOCK_LICENSES } from "./mock-data";

export function useLicenses() {
  const containerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const [licenses, setLicenses] = useState<LicenseKey[]>(MOCK_LICENSES);
  const [isLoading, setIsLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState<LicenseStatus | "all">("all");
  const [productType, setProductType] = useState<LicenseKey["productType"] | "all">("all");
  const [sortField, setSortField] = useState<LicenseSortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const filteredLicenses = useMemo(() => {
    return licenses.filter((l) => {
      const matchesSearch = !searchQuery || l.code.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = status === "all" || l.status === status;
      const matchesType = productType === "all" || l.productType === productType;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [licenses, searchQuery, status, productType]);

  const sortedLicenses = useMemo(() => {
    return [...filteredLicenses].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "createdAt":
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
        case "status":
          comparison = a.status.localeCompare(b.status);
          break;
        case "productType":
          comparison = a.productType.localeCompare(b.productType);
          break;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });
  }, [filteredLicenses, sortField, sortOrder]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, status, productType]);

  const paginatedLicenses = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedLicenses.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedLicenses, currentPage]);

  const totalPages = Math.max(1, Math.ceil(sortedLicenses.length / itemsPerPage));

  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const flipTriggerRef = useRef<"sort" | "viewMode" | null>(null);
  const isAnimatingRef = useRef(false);

  useGSAP(() => {
    if (!headerRef.current) return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    gsap.fromTo(headerRef.current.children, 
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.4, ease: "power3.out", stagger: 0.1 }
    );
  }, { scope: headerRef });

  useGSAP(() => {
    if (!gridRef.current || isAnimatingRef.current) return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      gsap.set(gridRef.current.querySelectorAll(".license-card, .license-row"), { autoAlpha: 1 });
      return;
    }

    const items = gridRef.current.querySelectorAll(".license-card, .license-row");
    items.forEach((item) => {
      if (!gsap.isTweening(item)) gsap.set(item, { autoAlpha: 1 });
    });

    ScrollTrigger.batch(".license-card, .license-row", {
      onEnter: (elements) => {
        gsap.fromTo(elements,
          { autoAlpha: 0, y: 20, scale: 0.98 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.4, ease: "power3.out", stagger: 0.05 }
        );
      },
      once: true,
      start: "top 95%",
    });
    ScrollTrigger.refresh();
  }, { scope: gridRef });

  const handleSortChange = useCallback((field: LicenseSortField, order: "asc" | "desc") => {
    if (!gridRef.current || isAnimatingRef.current) return;
    if (field === sortField && order === sortOrder) return;

    const items = gridRef.current.querySelectorAll("[data-flip-id]");
    if (items.length > 0) {
      items.forEach(i => gsap.killTweensOf(i));
      flipStateRef.current = Flip.getState(items, { props: "opacity", simple: true });
      flipTriggerRef.current = "sort";
    }

    flushSync(() => {
      setSortField(field);
      setSortOrder(order);
    });
  }, [sortField, sortOrder]);

  const handleViewModeChange = useCallback((mode: "grid" | "list") => {
    if (!gridRef.current || isAnimatingRef.current) return;
    if (mode === viewMode) return;

    const items = gridRef.current.querySelectorAll("[data-flip-id]");
    if (items.length > 0) {
      items.forEach(i => gsap.killTweensOf(i));
      flipStateRef.current = Flip.getState(items, { props: "opacity,borderRadius", simple: true });
      flipTriggerRef.current = "viewMode";
    }

    flushSync(() => {
      setViewMode(mode);
    });
  }, [viewMode]);

  useLayoutEffect(() => {
    if (!flipStateRef.current || !gridRef.current) return;
    
    const items = gridRef.current.querySelectorAll("[data-flip-id]");
    if (items.length === 0) {
      flipStateRef.current = null;
      return;
    }

    isAnimatingRef.current = true;
    items.forEach(i => gsap.killTweensOf(i));
    
    items.forEach(i => (i as HTMLElement).style.transition = "none");

    requestAnimationFrame(() => {
      if (!flipStateRef.current) return;
      Flip.from(flipStateRef.current, {
        targets: items,
        duration: 0.4,
        ease: "power2.out",
        absolute: true,
        overwrite: true,
        onComplete: () => {
          items.forEach(i => (i as HTMLElement).style.transition = "");
          isAnimatingRef.current = false;
        }
      });
      flipStateRef.current = null;
    });
  }, [sortField, sortOrder, viewMode]);

  const handleSelect = useCallback((id: string, selected: boolean) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (selected) next.add(id); else next.delete(id);
      return next;
    });
  }, []);

  const handleRevoke = useCallback((id: string) => {
    setLicenses(prev => prev.map(l => l.id === id ? { ...l, status: "revoked" } : l));
    toast.success("License key revoked");
  }, []);

  const handleGenerate = async (data: any) => {
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        const newKeys: LicenseKey[] = Array.from({ length: data.quantity }).map((_, i) => ({
          id: `new-${Date.now()}-${i}`,
          code: `ORCH-2024-${Math.random().toString(36).substr(2, 4).toUpperCase()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`,
          batchId: `batch-new`,
          status: "active",
          productType: data.type,
          createdAt: new Date().toISOString(),
        }));
        setLicenses(prev => [...newKeys, ...prev]);
        resolve();
      }, 1500);
    });
  };

  const handleImport = useCallback(async (payload: { name: string; type: LicenseKey['productType']; expiry?: string | undefined; codes: string[] }) => {
    const { name, type, expiry, codes } = payload;
    // Try to persist to backend if available
    try {
      const res = await fetch('/api/licenses/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batchName: name, productType: type, expiry, codes }),
      });
      if (!res.ok) throw new Error('Backend import failed');
      const created = await res.json();
      // Expect created to be array of created license objects
      if (Array.isArray(created) && created.length > 0) {
        setLicenses(prev => [...created, ...prev]);
        toast.success(`Imported ${created.length} keys`);
        return;
      }
    } catch (e) {
      // Fallback to local creation
      const newKeys: LicenseKey[] = codes.map((code, i) => ({
        id: `imp-${Date.now()}-${i}`,
        code,
        batchId: `batch-${Date.now()}`,
        status: 'active',
        productType: type,
        createdAt: new Date().toISOString(),
      }));
      setLicenses(prev => [...newKeys, ...prev]);
      toast.success(`Imported ${newKeys.length} keys (local)`);
    }
  }, []);

  return {
    containerRef,
    headerRef,
    gridRef,
    licenses,
    isLoading,
    viewMode,
    searchQuery,
    setSearchQuery,
    status,
    setStatus,
    productType,
    setProductType,
    sortField,
    sortOrder,
    handleSortChange,
    selectedIds,
    setSelectedIds,
    isGenerateModalOpen,
    setIsGenerateModalOpen,
    sortedLicenses,
    paginatedLicenses,
    currentPage,
    setCurrentPage,
    totalPages,
    handleViewModeChange,
    handleSelect,
    handleRevoke,
    handleImport,
    handleGenerate,
  };
}
