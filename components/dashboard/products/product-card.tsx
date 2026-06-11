"use client";

import { memo, useRef, useCallback, forwardRef, useEffect } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  type Product as Product,
  productStatusConfig,
  categoryConfig,
} from "@/types/product-types";
import { gsap } from "@/lib/gsap-setup";
import {
  MoreHorizontalIcon,
  EditIcon,
  TrashIcon,
  PackagePlus,
} from "@/components/shared/icons";
import { SkuBadge } from "@/components/shared/SkuBadge";
import { RowCard } from "@/components/shared/RowCard";

// icons imported from components/shared/icons

// HELPERS
const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);

// ============================================================================
// PRODUCT CARD GRID VIEW - Premium glassmorphism card
// ============================================================================
interface ProductCardProps {
  product: Product;
  isSelected?: boolean;
  onSelect?: (id: string, selected: boolean) => void;
  onEdit?: (product: Product) => void;
  onDelete?: (product: Product) => void;
  onViewDetail?: (product: Product) => void;
  onStockEntry?: (product: Product) => void;
  className?: string;
}

export const ProductCard = memo(
  forwardRef<HTMLDivElement, ProductCardProps>(function ProductCard(
    {
      product,
      isSelected = false,
      onSelect,
      onEdit,
      onDelete,
      onViewDetail,
      onStockEntry,
      className,
    },
    ref,
  ) {
    const cardRef = useRef<HTMLDivElement>(null);
    const imageRef = useRef<HTMLDivElement>(null);

    const cardElement = (ref as React.RefObject<HTMLDivElement>) || cardRef;

    const isLowStock = product.stock_quantity < 5;
    const isOutOfStock = product.stock_quantity === 0;
    const catConfig =
      categoryConfig[product.specs_config?.category || "starter"];

    // Selection: subtle ring, no scale animation
    const handleCheckboxClick = useCallback(() => {
      onSelect?.(product.id, !isSelected);
    }, [product.id, isSelected, onSelect]);

    // Click to view detail (FLIP expansion)
    const handleCardClick = useCallback(
      (e: React.MouseEvent) => {
        // Don't trigger if clicking checkbox or menu
        if (
          (e.target as HTMLElement).closest(
            'button, [role="checkbox"], [role="menuitem"]',
          )
        )
          return;
        onViewDetail?.(product);
      },
      [product, onViewDetail],
    );

    return (
      <div
        ref={cardElement}
        data-flip-id={product.id}
        className={cn(
          "product-card group relative cursor-pointer overflow-hidden rounded-2xl",
          "border border-slate-200/60 bg-white",
          "shadow-sm shadow-slate-900/5",
          "transition-shadow duration-200 ease-out",
          "hover:shadow-md hover:shadow-slate-900/8",
          isSelected && "border-orchid-main/40 ring-2 ring-orchid-main/50",
          isOutOfStock && "opacity-70",
          className,
        )}
        onClick={handleCardClick}
      >
        {/* Selection checkbox */}
        <div className="absolute top-3 left-3 z-20">
          <Checkbox
            checked={isSelected}
            onCheckedChange={handleCheckboxClick}
            className={cn(
              "h-5 w-5 rounded-md border-2 transition-opacity duration-150",
              "data-[state=checked]:border-orchid-main data-[state=checked]:bg-orchid-main",
              "opacity-0 group-hover:opacity-100 data-[state=checked]:opacity-100",
            )}
          />
        </div>

        {/* Out of Stock overlay */}
        {isOutOfStock && (
          <div className="absolute top-3 right-3 z-20">
            <Badge
              variant="outline"
              className="border-slate-300 bg-slate-900/5 px-2.5 py-1 text-[10px] font-semibold text-slate-600"
            >
              Out of Stock
            </Badge>
          </div>
        )}

        {/* Product Image - Improved aspect ratio */}
        <div
          ref={imageRef}
          className={cn(
            "relative aspect-5/4 overflow-hidden rounded-t-2xl bg-linear-to-br from-slate-50 to-slate-100",
            isOutOfStock && "grayscale-8",
          )}
        >
          {product.image_url ? (
            <Image
              src={product.image_url}
              alt={product.name}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <div className="rounded-2xl bg-white/50 p-4">
                <svg
                  className="h-12 w-12 text-slate-300"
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
            </div>
          )}

          {/* Hover overlay - subtle vignette */}
          <div className="absolute inset-0 bg-linear-to-t from-slate-900/8 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
        </div>

        {/* Card Content - Improved spacing */}
        <div className="card-inner space-y-3 px-5 pt-4 pb-4">
          {/* Category Row */}
          <div className="flex min-h-5 items-center justify-between gap-2">
            <span
              className={cn(
                "text-[9px] font-bold tracking-widest uppercase",
                catConfig.color,
              )}
            >
              {catConfig.label}
            </span>
          </div>

          {/* Product Name - Better typography */}
          <h3
            className={cn(
              "line-clamp-2 min-h-9 text-[13px] leading-tight font-semibold text-ink",
              isOutOfStock && "text-slate-500",
            )}
          >
            {product.name}
          </h3>

          {/* Price Section - Improved visual weight */}
          <div className="flex items-baseline gap-2">
            <span
              className={cn(
                "text-lg font-bold tracking-tight",
                isOutOfStock ? "text-slate-400" : "text-ink",
              )}
            >
              {formatCurrency(Number(product.price))}
            </span>
          </div>

          {/* Stock Indicator */}
          <div className="flex items-center justify-between border-t border-slate-100 pt-2">
            <div className="flex items-center gap-1.5">
              <div
                className={cn(
                  "h-1.5 w-1.5 rounded-full transition-colors",
                  isOutOfStock
                    ? "bg-slate-300"
                    : isLowStock
                      ? "bg-amber-500"
                      : "bg-emerald-500",
                )}
              />
              <p
                className={cn(
                  "text-[11px] font-medium",
                  isOutOfStock
                    ? "text-slate-400"
                    : isLowStock
                      ? "text-amber-700"
                      : "text-slate-600",
                )}
              >
                {product.stock_quantity} in stock
              </p>
            </div>

            {/* Action Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "h-8 w-8 rounded-lg",
                    "opacity-0 transition-opacity duration-150 group-hover:opacity-100",
                    "hover:bg-slate-100",
                  )}
                >
                  <MoreHorizontalIcon className="text-slate-500" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit?.(product);
                  }}
                  className="gap-2 text-sm"
                >
                  <EditIcon />
                  Edit Product
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    onStockEntry?.(product);
                  }}
                  className="gap-2 text-sm"
                >
                  <PackagePlus />
                  Inventory Entry
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete?.(product);
                  }}
                  className="gap-2 text-sm text-red-600 focus:text-red-600"
                >
                  <TrashIcon />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    );
  }),
);

// ============================================================================
// PRODUCT ROW LIST VIEW - Compact horizontal layout
// ============================================================================
export const ProductRow = memo(
  forwardRef<HTMLDivElement, ProductCardProps>(function ProductRow(
    {
      product,
      isSelected = false,
      onSelect,
      onEdit,
      onDelete,
      onViewDetail,
      onStockEntry,
      className,
    },
    ref,
  ) {
    const rowRef = useRef<HTMLDivElement>(null);

    const rowElement = (ref as React.RefObject<HTMLDivElement>) || rowRef;

    const isLowStock = product.stock_quantity < 5;
    const isOutOfStock = !product.is_published || product.stock_quantity === 0;
    const statusConfig =
      productStatusConfig[product.is_published ? "active" : "draft"];
    const catConfig =
      categoryConfig[product.specs_config?.category || "starter"];

    // Selection: no scale, just background tint
    const handleCheckboxClick = useCallback(() => {
      onSelect?.(product.id, !isSelected);
    }, [product.id, isSelected, onSelect]);

    // Click row to view detail
    const handleRowClick = useCallback(
      (e: React.MouseEvent) => {
        if (
          (e.target as HTMLElement).closest(
            'button, [role="checkbox"], [role="menuitem"]',
          )
        )
          return;
        onViewDetail?.(product);
      },
      [product, onViewDetail],
    );

    return (
      <RowCard
        ref={rowElement}
        dataFlipId={product.id}
        className={cn(
          "product-row product-card",
          isOutOfStock && "opacity-70",
          className,
        )}
        isSelected={isSelected}
        onClick={handleRowClick}
      >
        {/* Checkbox */}
        <Checkbox
          checked={isSelected}
          onCheckedChange={handleCheckboxClick}
          className={cn(
            "h-4 w-4 border-2",
            "data-[state=checked]:border-orchid-main data-[state=checked]:bg-orchid-main",
          )}
        />

        {/* Image Thumbnail */}
        <div
          className={cn(
            "relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-100",
            isOutOfStock && "grayscale-12",
          )}
        >
          {product.image_url ? (
            <Image
              src={product.image_url}
              alt={product.name}
              fill
              className="object-cover"
              sizes="48px"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <svg
                className="h-6 w-6 text-slate-300"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
              </svg>
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex items-center gap-2">
            <h3
              className={cn(
                "truncate text-sm font-medium",
                isOutOfStock ? "text-slate-500" : "text-ink",
              )}
            >
              {product.name}
            </h3>
            <span
              className={cn(
                "text-[9px] font-semibold tracking-wider uppercase",
                catConfig.color,
              )}
            >
              {catConfig.label}
            </span>
          </div>
          <div className="truncate text-xs">
            <SkuBadge sku={product.sku} />
          </div>
        </div>

        {/* Price */}
        <div className="w-24 text-right">
          <span
            className={cn(
              "text-sm font-semibold",
              isOutOfStock ? "text-slate-400" : "text-ink",
            )}
          >
            {formatCurrency(Number(product.price))}
          </span>
        </div>

        {/* Stock - no warning icon, just muted text for low/out */}
        <div className="w-20 text-right">
          <span
            className={cn(
              "text-sm font-medium",
              isOutOfStock
                ? "text-slate-400"
                : isLowStock
                  ? "text-amber-600"
                  : "text-slate-600",
            )}
          >
            {product.stock_quantity}
          </span>
        </div>

        {/* Status */}
        <div className="w-24">
          <Badge
            variant="outline"
            className={cn(
              "border-0 px-2 py-0 text-[10px] font-medium",
              isOutOfStock
                ? "bg-slate-100 text-slate-500"
                : statusConfig.bgColor,
              !isOutOfStock && statusConfig.color,
            )}
          >
            {statusConfig.label}
          </Badge>
        </div>

        {/* Actions */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-lg hover:bg-slate-100"
            >
              <MoreHorizontalIcon className="text-slate-500" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                onEdit?.(product);
              }}
              className="gap-2 text-sm"
            >
              <EditIcon />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                onStockEntry?.(product);
              }}
              className="gap-2 text-sm"
            >
              <PackagePlus />
              Inventory Entry
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                onDelete?.(product);
              }}
              className="gap-2 text-sm text-red-600 focus:text-red-600"
            >
              <TrashIcon />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </RowCard>
    );
  }),
);

// ============================================================================
// PRODUCT SKELETON - GSAP Shimmer Loading State
// ============================================================================

const useGSAPShimmer = (containerRef: React.RefObject<HTMLElement | null>) => {
  useEffect(() => {
    if (!containerRef.current) return;

    const shimmerElements =
      containerRef.current.querySelectorAll(".shimmer-bar");
    if (!shimmerElements.length) return;

    // Create shimmer gradient sweep animation
    const tl = gsap.timeline({ repeat: -1 });

    tl.fromTo(
      shimmerElements,
      { backgroundPosition: "-200% 0" },
      {
        backgroundPosition: "200% 0",
        duration: 1.5,
        ease: "none",
        stagger: { each: 0.1, from: "start" },
      },
    );

    return () => {
      tl.kill();
    };
  }, [containerRef]);
};

export const ProductCardSkeleton = memo(function ProductCardSkeleton({
  className,
}: {
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  useGSAPShimmer(containerRef);

  return (
    <div
      ref={containerRef}
      className={cn(
        "skeleton-item overflow-hidden rounded-2xl border-[0.5px] border-slate-200/30 bg-white/50 backdrop-blur-sm",
        className,
      )}
    >
      {/* Image skeleton */}
      <div
        className="shimmer-bar aspect-4/3"
        style={{
          background:
            "linear-gradient(90deg, #f1f5f9 0%, #e2e8f0 25%, #f1f5f9 50%, #e2e8f0 75%, #f1f5f9 100%)",
          backgroundSize: "200% 100%",
        }}
      />

      {/* Content skeleton */}
      <div className="space-y-3 p-4">
        <div className="flex justify-between">
          <div
            className="shimmer-bar h-3 w-16 rounded"
            style={{
              background:
                "linear-gradient(90deg, #e2e8f0 0%, #cbd5e1 50%, #e2e8f0 100%)",
              backgroundSize: "200% 100%",
            }}
          />
          <div
            className="shimmer-bar h-4 w-12 rounded-full"
            style={{
              background:
                "linear-gradient(90deg, #e2e8f0 0%, #cbd5e1 50%, #e2e8f0 100%)",
              backgroundSize: "200% 100%",
            }}
          />
        </div>
        <div
          className="shimmer-bar h-4 w-3/4 rounded"
          style={{
            background:
              "linear-gradient(90deg, #e2e8f0 0%, #cbd5e1 50%, #e2e8f0 100%)",
            backgroundSize: "200% 100%",
          }}
        />
        <div
          className="shimmer-bar h-4 w-1/2 rounded"
          style={{
            background:
              "linear-gradient(90deg, #e2e8f0 0%, #cbd5e1 50%, #e2e8f0 100%)",
            backgroundSize: "200% 100%",
          }}
        />
        <div className="mt-4 flex justify-between">
          <div
            className="shimmer-bar h-5 w-16 rounded"
            style={{
              background:
                "linear-gradient(90deg, #e2e8f0 0%, #cbd5e1 50%, #e2e8f0 100%)",
              backgroundSize: "200% 100%",
            }}
          />
          <div
            className="shimmer-bar h-8 w-8 rounded-lg"
            style={{
              background:
                "linear-gradient(90deg, #e2e8f0 0%, #cbd5e1 50%, #e2e8f0 100%)",
              backgroundSize: "200% 100%",
            }}
          />
        </div>
      </div>
    </div>
  );
});

export const ProductRowSkeleton = memo(function ProductRowSkeleton({
  className,
}: {
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  useGSAPShimmer(containerRef);

  const shimmerStyle = {
    background: "linear-gradient(90deg, #e2e8f0 0%, #cbd5e1 50%, #e2e8f0 100%)",
    backgroundSize: "200% 100%",
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        "skeleton-item flex items-center gap-4 rounded-xl px-4 py-3",
        "border-[0.5px] border-slate-200/30 bg-white/50 backdrop-blur-sm",
        className,
      )}
    >
      <div className="shimmer-bar h-4 w-4 rounded-sm" style={shimmerStyle} />
      <div className="shimmer-bar h-12 w-12 rounded-lg" style={shimmerStyle} />
      <div className="flex-1 space-y-2">
        <div className="shimmer-bar h-4 w-1/3 rounded" style={shimmerStyle} />
        <div className="shimmer-bar h-3 w-1/4 rounded" style={shimmerStyle} />
      </div>
      <div className="shimmer-bar h-4 w-16 rounded" style={shimmerStyle} />
      <div className="shimmer-bar h-4 w-12 rounded" style={shimmerStyle} />
      <div className="shimmer-bar h-5 w-16 rounded-full" style={shimmerStyle} />
      <div className="shimmer-bar h-8 w-8 rounded-lg" style={shimmerStyle} />
    </div>
  );
});
