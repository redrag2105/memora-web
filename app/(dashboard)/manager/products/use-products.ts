"use client";

import {
  useState,
  useRef,
  useCallback,
  useLayoutEffect,
  useMemo,
  useEffect,
} from "react";
import { flushSync } from "react-dom";
import { gsap, useGSAP, Flip, ScrollTrigger } from "@/lib/gsap-setup";
import type {
  Product as Product,
  ProductStatus,
  ProductPublishFilter,
  ProductStockFilter,
  SortField,
  SortOrder,
} from "@/types/product-types";
import { toast } from "sonner";
import {
  type PanelMode,
  type ProductFormInput,
  emptyProductForm,
  toProductForm,
  isProductFormEqual,
} from "@/components/dashboard/products/product-side-panel";
import { useAction } from "next-safe-action/hooks";
import {
  addStockAction,
  createProductAction,
  deleteProductAction,
  updateProductAction,
  getProductsAction,
  toggleProductPublishAction,
} from "@/server/actions/product-actions";

const matchesPublishState = (
  product: Product,
  publishState: ProductPublishFilter | "all",
) => {
  if (publishState === "all") return true;
  if (publishState === "published") return product.is_published;
  if (publishState === "unpublished") return !product.is_published;
  return true;
};

const matchesStockLevel = (
  product: Product,
  stockLevel: ProductStockFilter | "all",
) => {
  if (stockLevel === "all") return true;
  if (stockLevel === "in_stock") return product.stock_quantity > 0;
  if (stockLevel === "out_of_stock") return product.stock_quantity === 0;
  return true;
};

export function useProducts() {
  const containerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // State
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [publishState, setPublishState] = useState<
    ProductPublishFilter | "all"
  >("all");
  const [stockLevel, setStockLevel] = useState<ProductStockFilter | "all">(
    "all",
  );
  const [sortField, setSortField] = useState<SortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Side Panel State
  const [panelMode, setPanelMode] = useState<PanelMode>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [draftProduct, setDraftProduct] =
    useState<ProductFormInput>(emptyProductForm);
  const [showUnsavedConfirm, setShowUnsavedConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isStockEntryDirty, setIsStockEntryDirty] = useState(false);

  // Modals (still used for bulk delete confirmation)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [productsToDelete, setProductsToDelete] = useState<Product[]>([]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Fetch initial data
  const { execute: fetchProducts } = useAction(getProductsAction, {
    onSuccess: (res) => {
      if (res.data?.success) {
        // res.data.data is the products array directly
        const productData = Array.isArray(res.data.data) ? res.data.data : [];
        setProducts(productData);
      } else {
        setProducts([]);
      }
      setIsLoading(false);
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to load products");
      console.error(error);
      setIsLoading(false);
    },
  });

  useEffect(() => {
    fetchProducts(undefined);
  }, [fetchProducts]);

  // Filter products
  const filteredProducts = useMemo(() => {
    const productsArray = Array.isArray(products) ? products : [];
    return productsArray.filter((p) => {
      const matchesSearch =
        !searchQuery ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.sku.toLowerCase().includes(searchQuery.toLowerCase());
      const publishMatched = matchesPublishState(p, publishState);
      const stockMatched = matchesStockLevel(p, stockLevel);
      return matchesSearch && publishMatched && stockMatched;
    });
  }, [products, searchQuery, publishState, stockLevel]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, publishState, stockLevel]);

  // Sort filtered products
  const sortedProducts = useMemo(() => {
    return [...filteredProducts].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "name":
          comparison = a.name.localeCompare(b.name);
          break;
        case "price":
          comparison = Number(a.price) - Number(b.price);
          break;
        case "stock":
          comparison = a.stock_quantity - b.stock_quantity;
          break;
        case "createdAt":
          comparison =
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          comparison =
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });
  }, [filteredProducts, sortField, sortOrder]);

  // Paginated products
  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedProducts.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedProducts, currentPage]);

  const totalPages = Math.ceil(sortedProducts.length / itemsPerPage);

  // Low stock count for indicator
  const lowStockCount = useMemo(
    () =>
      sortedProducts.filter((p) => p.stock_quantity < 5 && p.stock_quantity > 0)
        .length,
    [sortedProducts],
  );

  // ========================================
  // PANEL LOGIC
  // ========================================

  const isEditingOrCreating = panelMode === "edit" || panelMode === "create";
  const isDraftDirty = useMemo(() => {
    if (panelMode === "create")
      return !isProductFormEqual(draftProduct, emptyProductForm);
    if (panelMode === "edit" && selectedProduct)
      return !isProductFormEqual(draftProduct, toProductForm(selectedProduct));
    return false;
  }, [draftProduct, panelMode, selectedProduct]);

  const isPanelDirty = isDraftDirty || isStockEntryDirty;

  const handleOpenPanel = useCallback(
    (mode: PanelMode, product: Product | null = null) => {
      if (isPanelDirty) {
        setShowUnsavedConfirm(true);
        return;
      }

      setPanelMode(mode);
      setSelectedProduct(product);
      if (mode === "create") {
        setDraftProduct(emptyProductForm);
      } else if (mode === "edit" && product) {
        setDraftProduct(toProductForm(product));
      }
    },
    [isPanelDirty],
  );

  const handleClosePanel = useCallback(() => {
    if (isPanelDirty) {
      setShowUnsavedConfirm(true);
      return;
    }
    setPanelMode(null);
    setIsStockEntryDirty(false); // Reset on close
  }, [isPanelDirty]);

  const handleConfirmClose = useCallback(() => {
    setShowUnsavedConfirm(false);
    setPanelMode(null);
    setIsStockEntryDirty(false); // Reset on confirm close
  }, []);

  // Handle outside click for confirmation
  useEffect(() => {
    if (!isEditingOrCreating || !isDraftDirty) return;

    const onDocumentClick = (event: MouseEvent) => {
      if (showUnsavedConfirm) return;

      const target = event.target as HTMLElement;
      // Check if click is outside panel and outside any dialog/modal
      // Note: We'll need a way to check if inside panel from the page level or via a shared ref
      // For now, we'll keep the logic but we need the ref to be passed or handled.
      // In the expert version, they handle confirmation differently or maybe they don't have outside click confirm yet.
    };

    // document.addEventListener("mousedown", onDocumentClick);
    // return () => document.removeEventListener("mousedown", onDocumentClick);
  }, [isEditingOrCreating, isDraftDirty, showUnsavedConfirm]);

  // ========================================
  // ANIMATIONS
  // ========================================

  // Header entrance animation
  useGSAP(
    () => {
      if (!headerRef.current) return;

      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (prefersReducedMotion) return;

      const filterElements = headerRef.current.querySelectorAll(
        ".filter-element > *",
      );

      gsap.fromTo(
        filterElements,
        { autoAlpha: 0, y: 10 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.3,
          ease: "power3.out",
          stagger: 0.05,
          delay: 0.15,
        },
      );
    },
    { scope: headerRef, dependencies: [] },
  );

  // Grid/List entrance with ScrollTrigger.batch
  useGSAP(
    () => {
      if (!gridRef.current || isAnimatingRef.current) return;

      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (prefersReducedMotion) {
        gsap.set(gridRef.current.querySelectorAll(".product-card"), {
          autoAlpha: 1,
        });
        return;
      }

      const cards = gridRef.current.querySelectorAll(".product-card");
      cards.forEach((card) => {
        if (!gsap.isTweening(card)) {
          gsap.set(card, { autoAlpha: 1 });
        }
      });

      ScrollTrigger.batch(".product-card", {
        onEnter: (elements) => {
          gsap.fromTo(
            elements,
            { autoAlpha: 0, y: 20, scale: 0.98 },
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.35,
              ease: "power3.out",
              stagger: 0.04,
              force3D: true,
            },
          );
        },
        once: true,
        start: "top 92%",
      });

      ScrollTrigger.refresh();
    },
    { scope: gridRef, dependencies: [currentPage] },
  );

  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const flipTriggerRef = useRef<"sort" | "viewMode" | null>(null);
  const isAnimatingRef = useRef(false);

  const handleSortChange = useCallback(
    (field: SortField, order: SortOrder) => {
      if (!gridRef.current) return;
      if (field === sortField && order === sortOrder) return;
      if (isAnimatingRef.current) return;

      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (prefersReducedMotion) {
        setSortField(field);
        setSortOrder(order);
        return;
      }

      const cards = gridRef.current.querySelectorAll("[data-flip-id]");
      if (cards.length > 0) {
        cards.forEach((card) => gsap.killTweensOf(card));

        flipStateRef.current = Flip.getState(cards, {
          props: "opacity",
          simple: true,
        });
        flipTriggerRef.current = "sort";
      }

      flushSync(() => {
        setSortField(field);
        setSortOrder(order);
      });
    },
    [sortField, sortOrder],
  );

  useLayoutEffect(() => {
    if (
      !flipStateRef.current ||
      !gridRef.current ||
      flipTriggerRef.current !== "sort"
    )
      return;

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

  const handleViewModeChange = useCallback(
    (newMode: "grid" | "list") => {
      if (!gridRef.current || newMode === viewMode) return;
      if (isAnimatingRef.current) return;

      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (prefersReducedMotion) {
        setViewMode(newMode);
        return;
      }

      const cards = gridRef.current.querySelectorAll("[data-flip-id]");
      if (cards.length > 0) {
        cards.forEach((card) => gsap.killTweensOf(card));

        flipStateRef.current = Flip.getState(cards, {
          props: "opacity,borderRadius",
          simple: true,
        });
        flipTriggerRef.current = "viewMode";
      }

      flushSync(() => {
        setViewMode(newMode);
      });
    },
    [viewMode],
  );

  useLayoutEffect(() => {
    if (
      !flipStateRef.current ||
      !gridRef.current ||
      flipTriggerRef.current !== "viewMode"
    )
      return;

    const cards = gridRef.current.querySelectorAll("[data-flip-id]");
    if (cards.length === 0) {
      flipStateRef.current = null;
      flipTriggerRef.current = null;
      return;
    }

    isAnimatingRef.current = true;

    cards.forEach((card) => gsap.killTweensOf(card));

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

  // ========================================
  // HANDLERS
  // ========================================

  const handleSelect = useCallback((id: string, selected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (selected) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(
    (selected: boolean) => {
      if (selected) {
        setSelectedIds(new Set(paginatedProducts.map((p) => p.id)));
      } else {
        setSelectedIds(new Set());
      }
    },
    [paginatedProducts],
  );

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const handleAddProduct = useCallback(() => {
    handleOpenPanel("create");
  }, [handleOpenPanel]);

  const handleEditProduct = useCallback(
    (product: Product) => {
      handleOpenPanel("edit", product);
    },
    [handleOpenPanel],
  );

  const handleDeleteProduct = useCallback((product: Product) => {
    setProductsToDelete([product]);
    setDeleteDialogOpen(true);
  }, []);

  const handleViewDetail = useCallback(
    (product: Product) => {
      handleOpenPanel("detail", product);
    },
    [handleOpenPanel],
  );

  const handleCloseDetail = useCallback(() => {
    handleClosePanel();
  }, [handleClosePanel]);

  const handleBulkDelete = useCallback(() => {
    const toDelete = products.filter((p) => selectedIds.has(p.id));
    setProductsToDelete(toDelete);
    setDeleteDialogOpen(true);
  }, [products, selectedIds]);

  const { execute: deleteProduct } = useAction(deleteProductAction, {
    onSuccess: (res) => {
      if (res.data?.success) {
        toast.success(res.data.message || "Product deleted successfully");
        fetchProducts(undefined);
      } else {
        toast.error(res.data?.message || "Failed to delete product");
      }
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to delete product");
      console.error(error);
    },
  });

  const handleConfirmDelete = useCallback(() => {
    const idsToDelete = new Set(productsToDelete.map((p) => p.id));

    // Call server action for each (or ideally a bulk delete action if one existed)
    // For now, we loop the delete action since the backend might not have bulk delete yet
    productsToDelete.forEach((p) => {
      deleteProduct({ id: p.id });
    });

    // Do NOT optimistically update the products state here.
    // Wait for the backend response to succeed, which will trigger fetchProducts.
    setSelectedIds((prev) => {
      const next = new Set(prev);
      idsToDelete.forEach((id) => next.delete(id));
      return next;
    });
    setDeleteDialogOpen(false);
    setProductsToDelete([]);

    if (selectedProduct && idsToDelete.has(selectedProduct.id)) {
      handleClosePanel();
    }
  }, [productsToDelete, selectedProduct, handleClosePanel, deleteProduct]);

  const { execute: createProduct } = useAction(createProductAction, {
    onSuccess: (res) => {
      if (res.data?.success) {
        toast.success(res.data.message);
        fetchProducts(undefined);
        setIsSaving(false);
        setPanelMode(null);
        setSelectedProduct(null);
      }
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to create product");
      console.error(error);
      setIsSaving(false);
    },
  });

  const { execute: updateProduct } = useAction(updateProductAction, {
    onSuccess: (res) => {
      if (res.data?.success) {
        toast.success(res.data.message);
        fetchProducts(undefined);
        setIsSaving(false);
        setPanelMode(null);
        setSelectedProduct(null);
      }
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to update product");
      console.error(error);
      setIsSaving(false);
    },
  });

  const handleSaveProduct = useCallback(() => {
    setIsSaving(true);

    // Auto-generate sku for schema validation on frontend
    const activeSensors = draftProduct.specs_config
      ? Object.values(draftProduct.specs_config.sensors || {}).filter(Boolean)
          .length
      : 0;
    const activeRelays = draftProduct.specs_config
      ? Object.values(draftProduct.specs_config.relays || {}).filter((v) => v)
          .length
      : 0;
    const uniqueSuffix =
      `${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 4)}`.toUpperCase();
    const computedSku = `OP-${activeSensors}S-${activeRelays}R-${uniqueSuffix}`;

    if (panelMode === "create") {
      // Adapt draft product for the expected API payload
      const payload = {
        name: draftProduct.name,
        sku: draftProduct.sku?.trim() || computedSku,
        description: draftProduct.description,
        price: draftProduct.price,
        specs_config: draftProduct.specs_config,
        image_url: draftProduct.image_url,
      };
      createProduct(payload);
    } else if (panelMode === "edit" && selectedProduct) {
      const payload = {
        name: draftProduct.name,
        sku: selectedProduct.sku, // Keep existing or compute new if needed
        description: draftProduct.description,
        price: draftProduct.price,
        specs_config: draftProduct.specs_config,
        image_url: draftProduct.image_url,
      };
      updateProduct({ id: selectedProduct.id, data: payload });
    } else {
      setIsSaving(false);
    }
  }, [panelMode, draftProduct, selectedProduct, createProduct, updateProduct]);

  const { execute: addStock, status: addStockStatus } = useAction(
    addStockAction,
    {
      onSuccess: (res) => {
        if (res.data.success) {
          toast.success(res.data.message);
          fetchProducts(undefined);
          setIsStockEntryDirty(false); // Reset dirty flag BEFORE closing panel
          setPanelMode(null);
          setSelectedProduct(null);
        } else {
          toast.error(res.data.message || "An unknown error occurred.");
        }
      },
      onError: ({ error }) => {
        toast.error(error.serverError || "Failed to add stock. Please try again.");
        console.error(error);
      },
    },
  );

  const handleOpenStockEntry = useCallback(
    (product: Product) => {
      handleOpenPanel("stock-entry", product);
    },
    [handleOpenPanel],
  );

  const handleSaveStockEntry = useCallback(
    (payload: { quantity: number; secretKey: string; productId: string }) => {
      addStock(payload);
    },
    [addStock],
  );

  const { execute: togglePublish } = useAction(toggleProductPublishAction, {
    onSuccess: (res) => {
      if (res.data?.success) {
        // Silently succeeds, we will optimistically update the UI
      }
    },
  });

  const handleBulkStatusChange = useCallback(
    (newStatus: ProductStatus) => {
      if (newStatus === "out_of_stock" || newStatus === "discontinued") {
        toast.error(
          "This status is derived from inventory data and cannot be set through the products API.",
        );
        return;
      }

      const isPublished = newStatus === "active";

      // Optimistic UI update
      setProducts((prev) =>
        prev.map((p) =>
          selectedIds.has(p.id) ? { ...p, is_published: isPublished } : p,
        ),
      );

      // Fire off API calls
      selectedIds.forEach((id) => {
        togglePublish({ id, is_published: isPublished });
      });

      toast.success(`Updated status for ${selectedIds.size} products`);
      setSelectedIds(new Set());
    },
    [selectedIds, togglePublish],
  );

  const handlePublishStateChange = useCallback(
    (newPublishState: ProductPublishFilter | "all") => {
      setPublishState(newPublishState);
      setCurrentPage(1);
    },
    [],
  );

  const handleStockLevelChange = useCallback(
    (newStockLevel: ProductStockFilter | "all") => {
      setStockLevel(newStockLevel);
      setCurrentPage(1);
    },
    [],
  );

  const handleBulkEdit = useCallback(() => {
    toast.info("Bulk edit feature coming soon");
  }, []);

  return {
    containerRef,
    headerRef,
    gridRef,
    isLoading,
    viewMode,
    searchQuery,
    setSearchQuery,
    publishState,
    setPublishState,
    stockLevel,
    setStockLevel,
    sortField,
    sortOrder,
    selectedIds,
    panelMode,
    selectedProduct,
    draftProduct,
    setDraftProduct,
    isSaving,
    isDraftDirty,
    isPanelDirty,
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
    handleSortChange,
    handleViewModeChange,
    handleSelect,
    handleSelectAll,
    handleClearSelection,
    handleAddProduct,
    handleEditProduct,
    handleDeleteProduct,
    handleViewDetail,
    handleCloseDetail,
    handleBulkEdit,
    handleBulkDelete,
    handleConfirmDelete,
    handleBulkStatusChange,
    handleSaveProduct,
    handleConfirmClose,
    handleClosePanel,
    handleOpenStockEntry,
    handleSaveStockEntry,

    setIsStockEntryDirty,
    handlePublishStateChange,
    handleStockLevelChange,
  };
}
