// ============================================================================
// PRODUCT MANAGEMENT COMPONENTS & HOOKS
// ============================================================================

// Product Display Components
export { ProductCard, ProductRow, ProductCardSkeleton, ProductRowSkeleton } from "./product-card";
export { ProductTable } from "./product-table";
export { ProductSidePanel } from "./product-side-panel";
export { ProductFilters, ProductSort } from "./product-filters";
export { BulkActionBar, DeleteConfirmationContent } from "./bulk-action-bar";

// Animation Hooks
export {
  // Entrance animations
  useFlipEntranceAnimation,
  useProductTableAnimation, // Legacy alias
  
  // DrawSVG technical borders
  useDrawSVGBorder,
  
  // Data update effects
  useScrambleTextUpdate,
  
  // Haptic feedback (deprecated - prefer subtle scale animations)
  useHapticWiggle,
  
  // 3D parallax
  useObserver3DTilt,
  
  // Row/UI interactions
  useProductRowHover,
  useInlineEditAnimation,
  useFloatingActionBar,
  useDrawerAnimation,
  useImageGlow,
  useEmptyStateAnimation,
  
  // Button animations
  useAddProductButton,
  useLowStockPulseGlow,
} from "./use-product-animations";
