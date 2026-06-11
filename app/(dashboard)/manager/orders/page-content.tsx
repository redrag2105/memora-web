"use client";

import {
  OrderBulkActionBar,
  OrderCancelModal,
  OrderCard,
  OrderCardSkeleton,
  OrderFilters,
  OrderRow,
  OrderRowSkeleton,
} from "@/components/dashboard/orders";
import { OrderDetailModal } from "@/components/dashboard/orders/order-detail-modal";
import { DashboardShell } from "@/components/shared/dashboard/dashboard-shell";
import { mockUser } from "@/components/shared/dashboard/mock-user";
import { CustomPagination } from "@/components/shared/custom-pagination";
import { Checkbox } from "@/components/ui/checkbox";
import { DashboardHeader } from "@/features/manager/components/dashboard-header";
import { cn } from "@/lib/utils";
import { useOrders } from "./use-orders";

export default function OrdersPageContent() {
  const {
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
    handleBulkStatusChange,
  } = useOrders();

  return (
    <DashboardShell user={mockUser}>
      <div ref={containerRef} className="min-h-screen pb-24">
        <div ref={headerRef} className="mb-8 space-y-6">
          <DashboardHeader
            title="Orders"
            subtitle="Track fulfillment, update statuses, and review order details."
          />

          <OrderFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            status={status}
            onStatusChange={handleStatusFilterChange}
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

        <div className="mb-6 flex items-center justify-between">
          <p className="text-sm text-slate-500">
            Showing <span className="font-semibold text-ink">{sortedOrders.length}</span> orders
            {pendingCount > 0 && (
              <span className="ml-3 text-amber-600">({pendingCount} pending)</span>
            )}
          </p>
        </div>

        <div ref={gridRef}>
          {isLoading ? (
            <div
              className={cn(
                viewMode === "grid"
                  ? "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                  : "space-y-2",
              )}
            >
              {Array.from({ length: 8 }).map((_, index) =>
                viewMode === "grid" ? (
                  <OrderCardSkeleton key={index} />
                ) : (
                  <OrderRowSkeleton key={index} />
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
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <path d="M16 10a4 4 0 01-8 0" />
                </svg>
              </div>
              <h3 className="mb-1 text-lg font-semibold text-ink">No orders found</h3>
              <p className="max-w-sm text-center text-sm text-slate-500">
                Try adjusting your filters to find what you&apos;re looking for.
              </p>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {paginatedOrders.map((order) => (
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
              <div className="flex items-center gap-4 rounded-xl bg-muted/50 px-4 py-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <Checkbox
                  checked={allSelected ? true : someSelected ? "indeterminate" : false}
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

              {paginatedOrders.map((order) => (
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

        <div className="mt-8">
          <CustomPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>

        <OrderBulkActionBar
          selectedCount={isDetailOpen ? 0 : selectedIds.size}
          onClearSelection={handleClearSelection}
          onBulkStatusChange={handleBulkStatusChange}
        />

        <OrderDetailModal
          isOpen={isDetailOpen}
          order={detailOrder}
          onClose={handleCloseDetail}
          onStatusChange={handleStatusChange}
          onInitiateCancel={handleInitiateCancel}
        />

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
