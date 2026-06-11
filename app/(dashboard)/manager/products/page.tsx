"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { DashboardShell } from "@/components/shared/dashboard/dashboard-shell";
import {
  ProductCard,
  ProductCardSkeleton,
  ProductTable,
  DeleteConfirmationContent,
} from "@/components/dashboard/products";
import { ProductSidePanel } from "@/components/dashboard/products/product-side-panel";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { CustomPagination } from "@/components/shared/custom-pagination";

// Skip SSR for components that use Radix UI Select (generates mismatching aria-controls IDs during hydration)
const ProductFilters = dynamic(
  () => import("@/components/dashboard/products/product-filters").then((m) => m.ProductFilters),
  { ssr: false }
);
const BulkActionBar = dynamic(
  () => import("@/components/dashboard/products/bulk-action-bar").then((m) => m.BulkActionBar),
  { ssr: false }
);

import { useProducts } from "./use-products";
import { mockUser } from "./mock-data";
import { gsap } from "@/lib/gsap-setup";
import { UnsavedChangesDialog } from "@/components/shared/unsaved-changes-dialog";

export default function ProductsPage() {
  const {
    containerRef,
    headerRef,
    gridRef,
    isLoading,
    viewMode,
    searchQuery,
    setSearchQuery,
    publishState,
    handlePublishStateChange,
    stockLevel,
    handleStockLevelChange,
    sortField,
    sortOrder,
    handleSortChange,
    selectedIds,
    panelMode,
    selectedProduct,
    draftProduct,
    setDraftProduct,
    isSaving,
    isDraftDirty,
    showUnsavedConfirm,
    setShowUnsavedConfirm,
    deleteDialogOpen,
    setDeleteDialogOpen,
    productsToDelete,
    currentPage,
    setCurrentPage,
    paginatedProducts,
    totalPages,
    sortedProducts,
    lowStockCount,
    handleViewModeChange,
    handleSelect,
    handleSelectAll,
    handleClearSelection,
    handleAddProduct,
    handleEditProduct,
    handleDeleteProduct,
    handleOpenStockEntry,
    handleViewDetail,
    handleBulkEdit,
    handleBulkDelete,
    handleConfirmDelete,
    handleBulkStatusChange,
    handleSaveProduct,
    handleConfirmClose,
    handleClosePanel,
    handleSaveStockEntry,
    setIsStockEntryDirty,
  } = useProducts();
  const panelWrapperRef = useRef<HTMLDivElement>(null);
  const panelContentRef = useRef<HTMLDivElement>(null);
  const prevPanelModeRef = useRef(panelMode);

  // -- Side-panel slide animation logic --------------------------------------------
  useEffect(() => {
    const prev = prevPanelModeRef.current;
    const curr = panelMode;
    prevPanelModeRef.current = curr;

    const wrapper = panelWrapperRef.current;
    const content = panelContentRef.current;
    if (!wrapper || !content) return;

    const wasOpen = prev !== null;
    const isOpen = curr !== null;

    gsap.killTweensOf([wrapper, content]);

    if (isOpen && !wasOpen) {
      // Open panel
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
      // Close panel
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
    } else if (isOpen && wasOpen && curr !== prev) {
      // Switch mode
      gsap.fromTo(
        content,
        { autoAlpha: 0, y: 8, scale: 0.99 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.28, ease: "power2.out" },
      );
    }
  }, [panelMode]);

  // Handle outside click for confirmation (if dirty)
  useEffect(() => {
    if (panelMode === null || showUnsavedConfirm) return;

    if (panelMode === "edit" || panelMode === "create") {
      if (isDraftDirty) {
        const onDocumentClick = (event: MouseEvent) => {
          const target = event.target as HTMLElement;
          const isInsidePanel = panelWrapperRef.current?.contains(target);
          const isInsideDialog = target.closest('[role="dialog"]');
          const isInsideToast = target.closest("[data-sonner-toast]");

          if (!isInsidePanel && !isInsideDialog && !isInsideToast) {
            setShowUnsavedConfirm(true);
          }
        };

        document.addEventListener("mousedown", onDocumentClick);
        return () => document.removeEventListener("mousedown", onDocumentClick);
      }
    }
  }, [panelMode, isDraftDirty, showUnsavedConfirm, setShowUnsavedConfirm]);

  return (
    <DashboardShell user={mockUser}>
      <div ref={containerRef} className="space-y-8">
        {/* -- TOP TOOLBAR (Always full width, not affected by panel) -- */}
        <div ref={headerRef} className="z-10">
          <ProductFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            publishState={publishState}
            onPublishStateChange={handlePublishStateChange}
            stockLevel={stockLevel}
            onStockLevelChange={handleStockLevelChange}
            sortField={sortField}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
            viewMode={viewMode}
            onViewModeChange={handleViewModeChange}
            onAddProduct={handleAddProduct}
          />
        </div>

        {/* -- MAIN CONTENT AREA (Flex container for Grid + Panel) -- */}
        <div className="flex gap-4 lg:gap-6">
          <div className="min-w-0 flex-1 space-y-6">
            {/* Products Count & Low Stock Warning */}
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">
                Showing{" "}
                <span className="font-semibold text-ink">
                  {sortedProducts.length}
                </span>{" "}
                products
                {lowStockCount > 0 && (
                  <span className="ml-3 text-amber-600">
                    ({lowStockCount} low stock)
                  </span>
                )}
              </p>
            </div>

            {/* Product Grid/List */}
            <div ref={gridRef}>
              {isLoading ? (
                <div
                  className={cn(
                    viewMode === "grid"
                      ? "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                      : "space-y-2",
                  )}
                >
                  {Array.from({ length: 8 }).map((_, i) => (
                    <ProductCardSkeleton key={i} />
                  ))}
                </div>
              ) : sortedProducts.length === 0 ? (
                <div className="empty-state flex flex-col items-center justify-center py-24">
                  <div className="mb-4 rounded-xl bg-paper p-6 ring-1 ring-foreground/10">
                    <svg
                      className="h-14 w-14 text-slate-300"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    >
                      <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
                      <polyline points="3.27,6.96 12,12.01 20.73,6.96" />
                      <line x1="12" y1="22.08" x2="12" y2="12" />
                    </svg>
                  </div>
                  <h3 className="mb-1 text-lg font-semibold text-ink">
                    No products found
                  </h3>
                  <p className="max-w-sm text-center text-sm text-slate-500">
                    Try adjusting your filters or add a new product to get
                    started.
                  </p>
                </div>
              ) : viewMode === "grid" ? (
                <div
                  className={cn(
                    "grid gap-6",
                    panelMode
                      ? "grid-cols-1 sm:grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3"
                      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
                  )}
                >
                  {paginatedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      isSelected={selectedIds.has(product.id)}
                      onSelect={handleSelect}
                      onEdit={handleEditProduct}
                      onDelete={handleDeleteProduct}
                      onViewDetail={handleViewDetail}
                      onStockEntry={handleOpenStockEntry}
                    />
                  ))}
                </div>
              ) : (
                <ProductTable
                  products={paginatedProducts}
                  selectedIds={selectedIds}
                  onSelectionChange={handleSelect}
                  onSelectAll={handleSelectAll}
                  onEdit={handleEditProduct}
                  onDelete={handleDeleteProduct}
                  onViewDetail={handleViewDetail}
                      onStockEntry={handleOpenStockEntry}
                    />
              )}
            </div>

            {/* Pagination */}
            <div>
              <CustomPagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          </div>

          {/* Product Side Panel */}
          <ProductSidePanel
            wrapperRef={panelWrapperRef}
            contentRef={panelContentRef}
            panelMode={panelMode}
            selectedProduct={selectedProduct}
            draftProduct={draftProduct}
            setDraftProduct={setDraftProduct}
            isSaving={isSaving}
            isDirty={isDraftDirty}
            onClose={handleClosePanel}
            onEdit={handleEditProduct}
            onDelete={handleDeleteProduct}
            onSave={handleSaveProduct}
            onCancelEdit={handleClosePanel}
            onSaveStockEntry={handleSaveStockEntry}
            onDirtyChange={setIsStockEntryDirty}
          />
        </div>

        {/* Bulk Action Bar */}
        <BulkActionBar
          selectedCount={selectedIds.size}
          onClearSelection={handleClearSelection}
          onBulkStatusChange={handleBulkStatusChange}
          onBulkEdit={handleBulkEdit}
          onBulkDelete={handleBulkDelete}
        />

        {/* Unsaved Changes Confirmation Dialog */}
        <UnsavedChangesDialog
          isOpen={showUnsavedConfirm}
          onClose={() => setShowUnsavedConfirm(false)}
          onConfirm={handleConfirmClose}
        />

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent className="rounded-xl sm:max-w-md">
            <DialogTitle className="sr-only">Confirm Deletion</DialogTitle>
            <DeleteConfirmationContent
              count={productsToDelete.length}
              productNames={productsToDelete.map((prod) => prod.name)}
              onConfirm={handleConfirmDelete}
              onCancel={() => setDeleteDialogOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>
    </DashboardShell>
  );
}


