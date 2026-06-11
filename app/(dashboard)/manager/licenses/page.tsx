"use client";

import { cn } from "@/lib/utils";
import { DashboardShell } from "@/components/shared/dashboard/dashboard-shell";
import { Checkbox } from "@/components/ui/checkbox";
import { LicenseFilters } from "@/components/dashboard/licenses/license-filters";
import { LicenseCard, LicenseCardSkeleton } from "@/components/dashboard/licenses/license-card";
import { LicenseRow, LicenseRowSkeleton } from "@/components/dashboard/licenses/license-row";
import { LicenseStats } from "@/components/dashboard/licenses/license-stats";
import { GenerateBatchModal } from "@/components/dashboard/licenses/generate-batch-modal";
import { CustomPagination } from "@/components/shared/custom-pagination";
import { useLicenses } from "./use-licenses";
import { mockUser } from "./mock-data";

export default function LicensesPage() {
  const {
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
  } = useLicenses();

  return (
    <DashboardShell user={{ name: "M", initials: "M", role: "manager" as const }}>
      <div ref={containerRef} className="min-h-screen pb-24 space-y-8">
        <div ref={headerRef} className="space-y-6">
          <LicenseStats licenses={licenses} />
          <LicenseFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            status={status}
            onStatusChange={setStatus}
            productType={productType}
            onProductTypeChange={setProductType}
            sortField={sortField}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
            viewMode={viewMode}
            onViewModeChange={handleViewModeChange}
            onGenerate={() => setIsGenerateModalOpen(true)}
          />
        </div>

        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-500">
            Showing <span className="font-semibold text-ink">{sortedLicenses.length}</span> keys
          </p>
        </div>

        <div ref={gridRef}>
          {isLoading ? (
            <div className={cn(
              viewMode === "grid" 
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" 
                : "space-y-2"
            )}>
              {Array.from({ length: 8 }).map((_, i) => (
                viewMode === "grid" ? <LicenseCardSkeleton key={i} /> : <LicenseRowSkeleton key={i} />
              ))}
            </div>
          ) : sortedLicenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="h-16 w-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                <span className="text-2xl">🔍</span>
              </div>
              <h3 className="text-lg font-semibold text-slate-900">No licenses found</h3>
              <p className="text-slate-500 max-w-sm mt-1">
                Try adjusting your filters or generate a new batch of keys.
              </p>
              <button 
                onClick={() => setIsGenerateModalOpen(true)}
                className="mt-4 text-orchid-main font-medium hover:underline"
              >
                Generate New Batch
              </button>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {paginatedLicenses.map((license) => (
                <LicenseCard
                  key={license.id}
                  license={license}
                  isSelected={selectedIds.has(license.id)}
                  onSelect={handleSelect}
                  onRevoke={handleRevoke}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-4 px-4 py-2 rounded-xl bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {(() => {
                  const allSelected = paginatedLicenses.length > 0 && paginatedLicenses.every((l) => selectedIds.has(l.id));
                  const someSelected = selectedIds.size > 0 && selectedIds.size < sortedLicenses.length;

                  const handleSelectAll = () => {
                    if (allSelected || someSelected) {
                      setSelectedIds((prev) => {
                        const next = new Set(prev);
                        paginatedLicenses.forEach((l) => next.delete(l.id));
                        return next;
                      });
                    } else {
                      setSelectedIds((prev) => {
                        const next = new Set(prev);
                        paginatedLicenses.forEach((l) => next.add(l.id));
                        return next;
                      });
                    }
                  };

                  return (
                    <Checkbox
                      checked={allSelected ? true : someSelected ? "indeterminate" : false}
                      onCheckedChange={handleSelectAll}
                      className="h-5 w-5 rounded-md border-2 data-[state=checked]:bg-orchid-main data-[state=checked]:border-orchid-main data-[state=indeterminate]:bg-orchid-main data-[state=indeterminate]:border-orchid-main"
                    />
                  );
                })()}
                <div className="w-64 shrink-0">License Key</div>
                <div className="w-32 shrink-0">Type</div>
                <div className="w-40 shrink-0">Status</div>
                <div className="flex-1 min-w-30">Details</div>
                <div className="w-10" />
              </div>
              {paginatedLicenses.map((license) => (
                <LicenseRow
                  key={license.id}
                  license={license}
                  isSelected={selectedIds.has(license.id)}
                  onSelect={handleSelect}
                  onRevoke={handleRevoke}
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

        <GenerateBatchModal
          isOpen={isGenerateModalOpen}
          onClose={() => setIsGenerateModalOpen(false)}
          onGenerate={handleGenerate}
          onImport={handleImport}
        />
      </div>
    </DashboardShell>
  );
}


