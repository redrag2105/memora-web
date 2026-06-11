"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { DashboardShell } from "@/components/shared/dashboard/dashboard-shell";
import {
  CustomerCard,
  CustomerCardSkeleton,
  CustomerFilters,
  CustomerRow,
  CustomerRowSkeleton,
  CustomerSidePanel,
} from "@/components/dashboard/customers";
import { CustomPagination } from "@/components/shared/custom-pagination";
import { Checkbox } from "@/components/ui/checkbox";
import { DashboardHeader } from "@/features/manager/components/dashboard-header";
import { gsap } from "@/lib/gsap-setup";
import { useCustomers } from "./use-customers";

export default function CustomersPage() {
  const c = useCustomers();

  const gridColsClass =
    c.viewMode === "grid"
      ? c.isDetailOpen
        ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-6"
        : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
      : "space-y-2";

  const panelWrapperRef = useRef<HTMLDivElement | null>(null);
  const panelContentRef = useRef<HTMLDivElement | null>(null);
  const prevPanelRef = useRef<boolean>(false);

  // Side-panel animation similar to products page
  useEffect(() => {
    const wasOpen = prevPanelRef.current;
    const isOpen = !!c.isDetailOpen;
    prevPanelRef.current = isOpen;

    const wrapper = panelWrapperRef.current;
    const content = panelContentRef.current;
    if (!wrapper || !content) return;

    gsap.killTweensOf([wrapper, content]);

    if (isOpen && !wasOpen) {
      gsap.fromTo(
        wrapper,
        { width: 0 },
        { width: 460, duration: 0.52, ease: "expo.out" },
      );
      gsap.fromTo(
        content,
        { autoAlpha: 0, x: 20, scale: 0.985 },
        {
          autoAlpha: 1,
          x: 0,
          scale: 1,
          duration: 0.42,
          delay: 0.08,
          ease: "power3.out",
        },
      );
    } else if (!isOpen && wasOpen) {
      gsap.to(content, {
        autoAlpha: 0,
        x: 15,
        duration: 0.24,
        ease: "power2.in",
      });
      gsap.to(wrapper, {
        width: 0,
        duration: 0.34,
        ease: "power2.inOut",
        delay: 0.14,
      });
    }
  }, [c.isDetailOpen]);

  return (
    <DashboardShell user={{ name: "Manager", initials: "M", role: "manager" }}>
      <div ref={c.containerRef} className="space-y-8">
        <div ref={c.headerRef} className="z-10">
          <CustomerFilters
            searchQuery={c.searchQuery}
            onSearchChange={c.setSearchQuery}
            status={c.status}
            onStatusChange={c.setStatus}
            sortField={c.sortField}
            sortOrder={c.sortOrder}
            onSortChange={c.handleSortChange}
            viewMode={c.viewMode}
            onViewModeChange={c.handleViewModeChange}
          />
        </div>

        <div className="flex items-stretch gap-4 lg:gap-6">
          <div className="min-w-0 flex-1 space-y-6">
            <div className="mb-6 flex items-center justify-between">
              <p className="text-sm text-slate-500">
                Showing{" "}
                <span className="font-semibold text-ink">
                  {c.sortedCustomers.length}
                </span>{" "}
                customers
              </p>
            </div>

            <div ref={c.gridRef}>
              {c.isLoading ? (
                <div className={cn(gridColsClass)}>
                  {Array.from({ length: 8 }).map((_, i) => (
                    <CustomerCardSkeleton key={i} />
                  ))}
                </div>
              ) : c.sortedCustomers.length === 0 ? (
                <div className="empty-state flex flex-col items-center justify-center py-24">
                  <div className="mb-4 rounded-xl bg-paper p-6 ring-1 ring-foreground/10">
                    <svg
                      className="h-14 w-14 text-slate-300"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    >
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                      <circle cx="9" cy="7" r="4"></circle>
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                      <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                    </svg>
                  </div>
                  <h3 className="mb-1 text-lg font-semibold text-ink">
                    No customers found
                  </h3>
                  <p className="max-w-sm text-center text-sm text-slate-500">
                    Try adjusting your search or filters.
                  </p>
                </div>
              ) : c.viewMode === "grid" ? (
                <div className={gridColsClass}>
                  {c.paginatedCustomers.map((customer) => (
                    <CustomerCard
                      key={customer.id}
                      customer={customer}
                      isSelected={c.selectedIds.has(customer.id)}
                      onSelect={c.handleSelect}
                      onViewDetail={c.handleViewDetail}
                      onStatusChange={c.handleStatusChange}
                      onContact={() => {}}
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center gap-4 rounded-xl bg-muted/50 px-4 py-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    <Checkbox
                      checked={
                        c.paginatedCustomers.length > 0 &&
                        c.paginatedCustomers.every((p) =>
                          c.selectedIds.has(p.id),
                        )
                      }
                      className="h-4 w-4 border-2 data-[state=checked]:border-orchid-main data-[state=checked]:bg-orchid-main"
                      onCheckedChange={(checked) => {
                        if (checked === true) {
                          c.paginatedCustomers.forEach((p) =>
                            c.handleSelect(p.id, true),
                          );
                        } else {
                          c.paginatedCustomers.forEach((p) =>
                            c.handleSelect(p.id, false),
                          );
                        }
                      }}
                    />
                    <div className="w-64 shrink-0">Customer</div>
                    <div className="w-32 shrink-0">Status</div>
                    <div className="min-w-30 flex-1">Join Date</div>
                    <div className="w-24 shrink-0 text-center">Orders</div>
                    <div className="w-32 shrink-0 text-right">Spent</div>
                    <div className="w-10" />
                  </div>
                  {c.paginatedCustomers.map((customer) => (
                    <CustomerRow
                      key={customer.id}
                      customer={customer}
                      isSelected={c.selectedIds.has(customer.id)}
                      onSelect={c.handleSelect}
                      onViewDetail={c.handleViewDetail}
                      onStatusChange={c.handleStatusChange}
                      onContact={() => {}}
                    />
                  ))}
                </div>
              )}

              <div className="mt-8">
                <CustomPagination
                  currentPage={c.currentPage}
                  totalPages={c.totalPages}
                  onPageChange={c.setCurrentPage}
                />
              </div>
            </div>
          </div>

          <CustomerSidePanel
            wrapperRef={panelWrapperRef}
            contentRef={panelContentRef}
            panelMode={c.isDetailOpen ? "detail" : null}
            selectedCustomer={c.detailCustomer}
            onClose={() => c.setIsDetailOpen(false)}
            onStatusChange={c.handleStatusChange}
            onContact={() => {}}
          />
        </div>
      </div>
    </DashboardShell>
  );
}
