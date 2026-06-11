"use client";

import { useRef, useState, useCallback } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { gsap, prefersReducedMotion } from "@/lib/gsap-setup";
import { useDashboardAnimations } from "@/features/manager/hooks/use-dashboard-animations";
import { StatCards, type DashboardStats } from "./stat-cards";
import { RevenueChart } from "./revenue-chart";
import { MonthlyComparisonChart } from "./monthly-comparison-chart";
import { OrdersTable, type OrderData } from "./orders-table";
import { ContentReview, type ContentData } from "./content-review";
import { LicenseActivity, type LicenseData } from "./license-activity";
import { QuickActions } from "./quick-actions";
import { DashboardHeader } from "@/features/manager/components/dashboard-header";
import { OrderBulkActionBar } from "@/components/dashboard/orders/order-bulk-bar";
import { toast } from "sonner";
import type { OrderStatus } from "@/types/order-types";

// ============================================================================
// TYPES — Re-export for page consumption
// ============================================================================
export type ManagerDashboardStats = DashboardStats;
export type ManagerOrderData = OrderData;
export type ManagerContentData = ContentData;
export type ManagerLicenseData = LicenseData;

export interface ManagerDashboardProps {
  stats: DashboardStats;
  orders: ManagerOrderData[];
  content: ContentData[];
  licenseActivity: LicenseData[];
  revenueTrend?: any[];
  monthlyGrowth?: any[];
  onApproveContent?: (id: string) => void;
  onRejectContent?: (id: string) => void;
  onViewAllOrders?: () => void;
  onViewAllContent?: () => void;
  onViewAllLicenses?: () => void;
  onUpdateOrderStatus?: (id: string, newStatus: string) => void;
  onBulkUpdateStatus?: (ids: string[], newStatus: string) => void;
}

// ============================================================================
// TAB CONFIG
// ============================================================================
const TABS = [
  { id: "overview", label: "Overview" },
  { id: "orders", label: "Orders" },
  // { id: "content", label: "Content" },
  // { id: "licenses", label: "Licenses" },
] as const;

type TabId = (typeof TABS)[number]["id"];

// ============================================================================
// MAIN DASHBOARD COMPONENT
// ============================================================================
export function ManagerDashboard({
  stats,
  orders,
  content,
  licenseActivity,
  revenueTrend = [],
  monthlyGrowth = [],
  onApproveContent,
  onRejectContent,
  onViewAllOrders,
  onViewAllContent,
  onViewAllLicenses,
  onUpdateOrderStatus,
  onBulkUpdateStatus,
}: ManagerDashboardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set());

  // Initialize dashboard animations
  useDashboardAnimations(containerRef);

  // Tab change with animation
  const handleTabChange = useCallback((value: string) => {
    setActiveTab(value as TabId);

    // Animate the new tab content in
    requestAnimationFrame(() => {
      if (prefersReducedMotion()) return;
      const container = containerRef.current;
      if (!container) return;

      const content = container.querySelector(`[data-tab-content="${value}"]`);
      if (content) {
        gsap.fromTo(
          content,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" }
        );
      }
    });
  }, []);

  // Handle selection logic
  const handleSelectionChange = useCallback((id: string, selected: boolean) => {
    setSelectedOrderIds((prev) => {
      const next = new Set(prev);
      if (selected) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }, []);

  const handleSelectAllOrders = useCallback((selected: boolean) => {
    if (selected) {
      setSelectedOrderIds(new Set(orders.map((o) => o.id)));
    } else {
      setSelectedOrderIds(new Set());
    }
  }, [orders]);

  const handleBulkStatusChange = useCallback((newStatus: OrderStatus) => {
    if (selectedOrderIds.size === 0) return;

    const ids = Array.from(selectedOrderIds);
    onBulkUpdateStatus?.(ids, newStatus);
    
    // Toast notification with premium vibe
    toast.success(`Updated ${selectedOrderIds.size} orders`, {
      description: `All selected orders are now ${newStatus}.`,
      icon: <span className="text-orchid-main font-bold">✨</span>,
    });

    setSelectedOrderIds(new Set());
  }, [selectedOrderIds, onBulkUpdateStatus]);

  const handleSingleStatusChange = useCallback((id: string, newStatus: string) => {
    onUpdateOrderStatus?.(id, newStatus);
    
    toast.success(`Order ${id} updated`, {
      description: `Status changed to ${newStatus}.`,
    });
  }, [onUpdateOrderStatus]);

  // Get time-based greeting
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div ref={containerRef} className="space-y-7">
      <DashboardHeader 
        title="Manager" 
        greeting={greeting}
        subtitle="Here's what's happening across your operations today." 
      />

      {/* ──────────────────────────────────────────────────────────── */}
      {/* KPI STAT CARDS                                              */}
      {/* ──────────────────────────────────────────────────────────── */}
      <StatCards stats={stats} />

      {/* ──────────────────────────────────────────────────────────── */}
      {/* QUICK ACTIONS                                               */}
      {/* ──────────────────────────────────────────────────────────── */}
      {/* <QuickActions /> */}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* TABBED CONTENT                                              */}
      {/* ──────────────────────────────────────────────────────────── */}
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="dash-tabs"
      >
        <TabsList className="h-10 rounded-xl border border-ink/[0.04] bg-paper-dark/80 p-1">
          {TABS.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className={cn(
                "rounded-lg px-4 text-xs font-semibold uppercase tracking-wider transition-all",
                "data-[state=active]:bg-white data-[state=active]:text-ink data-[state=active]:shadow-sm",
                "data-[state=inactive]:text-ink-light/50 data-[state=inactive]:hover:text-ink-light"
              )}
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* ── OVERVIEW TAB ── */}
        <TabsContent
          value="overview"
          data-tab-content="overview"
          className="dash-content mt-6 space-y-6"
        >
          <RevenueChart initialData={revenueTrend} />
          <MonthlyComparisonChart initialData={monthlyGrowth} />
        </TabsContent>

        {/* ── ORDERS TAB ── */}
        <TabsContent
          value="orders"
          data-tab-content="orders"
          className="mt-6 dash-content"
        >
          <OrdersTable 
            orders={orders} 
            limit={5} 
            onViewAll={onViewAllOrders}
            selectedIds={selectedOrderIds}
            onSelectionChange={handleSelectionChange}
            onSelectAll={handleSelectAllOrders}
            onStatusChange={handleSingleStatusChange}
          />
        </TabsContent>

        {/* ── CONTENT TAB ── */}
        {/* <TabsContent
          value="content"
          data-tab-content="content"
          className="mt-6 dash-content"
        >
          <ContentReview
            content={content}
            onApprove={onApproveContent}
            onReject={onRejectContent}
            onViewAll={onViewAllContent}
          />
        </TabsContent> */}

        {/* ── LICENSES TAB ── */}
        {/* <TabsContent
          value="licenses"
          data-tab-content="licenses"
          className="mt-6 dash-content"
        >
          <LicenseActivity
            licenses={licenseActivity}
            onViewAll={onViewAllLicenses}
          />
        </TabsContent> */}
      </Tabs>

      {/* Bulk Action Bar for Orders */}
      {activeTab === "orders" && (
        <OrderBulkActionBar
          selectedCount={selectedOrderIds.size}
          onClearSelection={() => setSelectedOrderIds(new Set())}
          onBulkStatusChange={handleBulkStatusChange}
        />
      )}
    </div>
  );
}
