"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRouter } from "next/navigation";
import { customerToast as toast } from "@/lib/ui/customer-toast";
import {
  defaultRingDesign,
  packageLabel,
  type BioOption,
  type RingDesign,
} from "@/components/shop-3d/ring-studio-config";
import {
  buildComponentGroups,
  flattenComponents,
  summaryFor,
  swatchFor,
  type ComponentId,
} from "@/components/shop/atelier/designer-types";
import { saveDesignToCart } from "@/lib/catalog/design-drafts";
import { withRingPackage } from "@/lib/prototype/ring-benefit-options";
import {
  buildStudioGemstoneOptions,
  buildStudioMaterialOptions,
  defaultCatalogRingDesign,
  designToCatalogStudioConfig,
  estimateCatalogDesignPrice,
  formatCatalogPrice,
} from "@/lib/catalog/studio-options";
import {
  addProductRing,
  createPrototypeDraft,
  loadPrototypeDraft,
  removeSecondRing,
  savePrototypeDraft,
  savePrototypeOrderSelection,
  touchDraft,
  validatePrototypeDraft,
  type PrototypeDesignDraft,
} from "@/lib/prototype/design-draft";
import { getPrototypeProduct } from "@/lib/prototype/catalog";
import { createPrototypeOrderId, loadPrototypeOrderById, prototypeCertifiedIssue } from "@/lib/prototype/orders";
import { useCertifiedStock } from "@/lib/prototype/use-certified-stock";
import type { CatalogGemstone, CatalogMaterial } from "@/types/catalog";
import { ComponentsMenu } from "./components-menu";
import { DesignCodeModal } from "./design-code-modal";
import { DesignerBottomPanel } from "./designer-bottom-panel";
import { DesignerHeader } from "./designer-header";
import { DesignerStage } from "./designer-stage";
import { DraftRingSwitcher } from "./draft-ring-switcher";
import {
  GemstonePanel,
  MaterialPanel,
  PackagePanel,
  ReadyPanel,
  SizePanel,
} from "./panels";
import {
  useDesignerPanelMotion,
  useDesignerReveal,
} from "./use-designer-motion";
import { RING_MOTION_DEFAULT } from "./constants";
import { AddRingPicker } from "./add-ring-picker";
import { CartSyncDialog } from "./cart-sync-dialog";

gsap.registerPlugin(useGSAP);

type RingDesignerProps = {
  productId: string;
  productName: string;
  basePrice: number;
  model3dUrl?: string;
  baseMaterialId?: string;
  availableMaterials?: CatalogMaterial[] | null;
  availableGemstones?: CatalogGemstone[] | null;
};

export function RingDesigner({
  productId,
  productName,
  basePrice,
  model3dUrl,
  baseMaterialId,
  availableMaterials,
  availableGemstones,
}: RingDesignerProps) {
  const router = useRouter();

  const [draft, setDraft] = useState<PrototypeDesignDraft>(() => {
    const initialDesign = availableMaterials?.length
      ? defaultCatalogRingDesign(productId, {
          materials: buildStudioMaterialOptions(availableMaterials),
          gemstones: buildStudioGemstoneOptions(availableGemstones),
          baseMaterialId,
        })
      : {
          ...defaultRingDesign(productId),
          gemstone: "diamond",
        };
    return createPrototypeDraft(productId, initialDesign, productName);
  });
  const [activeRingId, setActiveRingId] = useState("ring-1");
  const [componentIndex, setComponentIndex] = useState(0);
  const [panelOpen, setPanelOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const [codeOpen, setCodeOpen] = useState(false);
  const [reviewAction, setReviewAction] = useState<"cart" | "order">("cart");
  const [generating, setGenerating] = useState(false);
  const [syncToken, setSyncToken] = useState("");
  const [savedCartItemCount, setSavedCartItemCount] = useState(0);
  const [syncPromptOpen, setSyncPromptOpen] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [addRingOpen, setAddRingOpen] = useState(false);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);

  const panelBodyRef = useRef<HTMLDivElement>(null);
  const panelInnerRef = useRef<HTMLDivElement>(null);
  const stepContentRef = useRef<HTMLDivElement>(null);
  const chevronRef = useRef<HTMLSpanElement>(null);
  const panelHeightRef = useRef(0);
  const ringMotionRef = useRef({ ...RING_MOTION_DEFAULT });
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const washRef = useRef<HTMLDivElement>(null);
  const handStageRef = useRef<HTMLDivElement>(null);
  const handImageRef = useRef<HTMLImageElement>(null);
  const lightSweepRef = useRef<HTMLDivElement>(null);

  const activeItem =
    draft.items.find((item) => item.id === activeRingId) ?? draft.items[0];
  const design = activeItem.design;
  const activeCatalogProduct = getPrototypeProduct(design.productId);
  const activeProductName = activeCatalogProduct?.name ?? activeItem.name;
  const activeModel3dUrl =
    activeCatalogProduct?.model3dUrl ??
    (design.productId === productId ? model3dUrl : undefined);
  const materials = useMemo(
    () =>
      buildStudioMaterialOptions(
        activeCatalogProduct?.availableMaterials ??
          (design.productId === productId ? availableMaterials : []),
      ),
    [activeCatalogProduct, availableMaterials, design.productId, productId],
  );
  const gemstones = useMemo(
    () =>
      buildStudioGemstoneOptions(
        activeCatalogProduct?.availableGemstones ??
          (design.productId === productId ? availableGemstones : []),
      ),
    [activeCatalogProduct, availableGemstones, design.productId, productId],
  );

  useEffect(() => {
    let cancelled = false;
    const restoreDraft = () => {
      if (cancelled) return;
      const stored = loadPrototypeDraft(productId);
      if (!stored) return;
      setDraft(stored);
      setActiveRingId(stored.items[0].id);
    };
    queueMicrotask(restoreDraft);
    window.addEventListener("pageshow", restoreDraft);
    return () => {
      cancelled = true;
      window.removeEventListener("pageshow", restoreDraft);
    };
  }, [productId]);

  const updateDraft = (
    updater: (current: PrototypeDesignDraft) => PrototypeDesignDraft,
  ) => {
    setDraft((current) => {
      const next = touchDraft(updater(current));
      savePrototypeDraft(next);
      return next;
    });
  };

  const updateActiveDesign = (updater: (current: RingDesign) => RingDesign) => {
    updateDraft((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.id === activeItem.id
          ? { ...item, design: updater(item.design) }
          : item,
      ),
    }));
  };

  // If catalog options change or a legacy "none" is restored, select a real stone.
  useEffect(() => {
    if (gemstones.length === 0) return;
    const valid = gemstones.some((gemstone) => gemstone.id === design.gemstone);
    if (!valid || design.gemstone === "none") {
      updateActiveDesign((current) => ({
        ...current,
        gemstone: gemstones[0].id,
      }));
    }
    // updateActiveDesign intentionally follows the currently selected Ring Item.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRingId, design.gemstone, gemstones]);

  const groups = useMemo(
    () => buildComponentGroups(design, { includeGemstone: true }),
    [design],
  );
  const components = useMemo(() => flattenComponents(groups), [groups]);
  const total = components.length;
  const safeIndex = Math.min(componentIndex, Math.max(0, total - 1));
  const current = components[safeIndex];

  useEffect(() => {
    if (componentIndex > total - 1) {
      setComponentIndex(Math.max(0, total - 1));
    }
  }, [componentIndex, total]);

  const studioConfig = useMemo(
    () =>
      designToCatalogStudioConfig(
        design,
        materials,
        gemstones,
        activeModel3dUrl,
      ),
    [design, materials, gemstones, activeModel3dUrl],
  );
  const estimatedTotal = draft.items.reduce((totalPrice, item) => {
    const itemProduct = getPrototypeProduct(item.design.productId);
    const itemMaterials = buildStudioMaterialOptions(
      itemProduct?.availableMaterials ??
        (item.design.productId === productId ? availableMaterials : []),
    );
    const itemGemstones = buildStudioGemstoneOptions(
      itemProduct?.availableGemstones ??
        (item.design.productId === productId ? availableGemstones : []),
    );
    return (
      totalPrice +
      estimateCatalogDesignPrice(
        itemProduct?.basePrice ?? basePrice,
        item.design,
        itemMaterials,
        itemGemstones,
        itemProduct?.baseMaterialId ?? baseMaterialId,
      )
    );
  }, 0);
  const priceLabel = `Estimated ${formatCatalogPrice(estimatedTotal)}`;
  const certifiedStock = useCertifiedStock();
  const certifiedIssue = prototypeCertifiedIssue(draft, certifiedStock);
  const draftValidation = validatePrototypeDraft(draft);
  const validation = certifiedIssue ? { valid: false, issues: [...draftValidation.issues, certifiedIssue] } : draftValidation;
  const complete = validation.valid;

  useDesignerReveal({
    refs: {
      rootRef,
      headerRef,
      washRef,
      handStageRef,
      handImageRef,
      lightSweepRef,
      stepContentRef,
    },
    stepId: current?.id,
  });

  useDesignerPanelMotion({
    panelOpen,
    stepId: current?.id,
    packageLength: design.package ? 1 : 0,
    contentKey: `${complete}:${validation.issues.join("|")}`,
    rootRef,
    panelBodyRef,
    panelInnerRef,
    chevronRef,
    panelHeightRef,
  });

  const patch = (partial: Partial<RingDesign>) => {
    updateActiveDesign((currentDesign) => ({ ...currentDesign, ...partial }));
    if (Object.hasOwn(partial, "package")) {
      updateDraft((currentDraft) => ({ ...currentDraft, sourcePlan: null }));
    }
  };

  const canGoNext = () => {
    if (!current || safeIndex >= total - 1) return false;
    if (current.id === "package" && !design.package) return false;
    return true;
  };

  const goPrev = () => setComponentIndex((index) => Math.max(0, index - 1));
  const goNext = () => {
    if (!canGoNext()) return;
    setComponentIndex((index) => Math.min(total - 1, index + 1));
  };

  const jumpTo = (id: ComponentId) => {
    const index = components.findIndex((component) => component.id === id);
    if (index >= 0) {
      setComponentIndex(index);
      setMenuOpen(false);
      setPanelOpen(true);
    }
  };

  const selectRing = (ringId: string) => {
    setActiveRingId(ringId);
    setComponentIndex(0);
    setPanelOpen(true);
  };

  const handleOpenAddRing = () => {
    setAddRingOpen(true);
  };

  const handleAddRing = (secondProductId: string) => {
    const secondProduct = getPrototypeProduct(secondProductId);
    if (!secondProduct) return;
    const secondDesign = defaultCatalogRingDesign(secondProduct.id, {
      materials: buildStudioMaterialOptions(secondProduct.availableMaterials),
      gemstones: buildStudioGemstoneOptions(secondProduct.availableGemstones),
      baseMaterialId: secondProduct.baseMaterialId,
    });
    updateDraft((current) =>
      addProductRing(current, secondDesign, secondProduct.name),
    );
    setActiveRingId("ring-2");
    setComponentIndex(0);
    setAddRingOpen(false);
  };

  const handleRemoveSecondRing = () => {
    updateDraft(removeSecondRing);
    setActiveRingId("ring-1");
    setComponentIndex(0);
  };

  const handleOpenReview = (action: "cart" | "order") => {
    if (!complete || generating) return;
    setReviewAction(action);
    setSyncToken("");
    setSavedCartItemCount(0);
    setGenerateError(null);
    setCodeOpen(true);
  };

  const handleConfirm = async () => {
    if (!complete || generating) return;
    setGenerating(true);
    setGenerateError(null);
    try {
      const result = await saveDesignToCart({ ...draft, sourcePlan: null });
      setSyncToken(result.syncToken);
      setSavedCartItemCount(result.items.length);
      setCodeOpen(false);
      toast.success(
        `${result.items.length} ${result.items.length === 1 ? "ring" : "rings"} added to cart`,
        { description: "Saved in this browser—no sign-in required." },
      );
      setSyncPromptOpen(true);
    } catch (error) {
      setGenerateError(
        error instanceof Error ? error.message : "Failed to add items to cart",
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleCloseModal = () => {
    if (generating) return;
    setCodeOpen(false);
    setGenerateError(null);
  };

  const handleContinueToOrder = async () => {
    if (!complete || generating) return;
    setGenerating(true);
    try {
      const { items } = await saveDesignToCart({ ...draft, sourcePlan: null });
      const orderId = pendingOrderId && !loadPrototypeOrderById(pendingOrderId)
        ? pendingOrderId : createPrototypeOrderId();
      setPendingOrderId(orderId);
      savePrototypeOrderSelection(orderId, {
        ...draft, sourcePlan: null, cartEntries: items.map(({ id, addedAt }) => ({ id, addedAt })),
      });
      setCodeOpen(false);
      router.replace(`/orders/${encodeURIComponent(orderId)}`);
    } catch (error) {
      toast.error("Could not create the Order", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setGenerating(false);
    }
  };

  const choosePackage = (personalizationPackage: BioOption) => {
    if (design.package === personalizationPackage) return;
    const next = withRingPackage(design, personalizationPackage);
    patch({ package: next.package, memoryEnabled: next.memoryEnabled });
  };

  const rings = draft.items.map((item) => ({
    id: item.id,
    name: getPrototypeProduct(item.design.productId)?.name ?? item.name,
    packageLabel: packageLabel(item.design.package),
  }));

  return (
    <div
      ref={rootRef}
      className="relative isolate h-dvh overflow-hidden bg-ring-background text-ring-primary"
    >
      <DesignerStage
        studioConfig={studioConfig}
        motionRef={ringMotionRef}
        washRef={washRef}
        handStageRef={handStageRef}
        handImageRef={handImageRef}
        lightSweepRef={lightSweepRef}
      />

      <DesignerHeader
        productName={`${activeProductName} · Ring ${draft.items.findIndex((item) => item.id === activeItem.id) + 1}`}
        priceLabel={priceLabel}
        headerRef={headerRef}
      />

      <DraftRingSwitcher
        rings={rings}
        activeRingId={activeRingId}
        onSelect={selectRing}
        onAdd={handleOpenAddRing}
        onRemoveSecond={handleRemoveSecondRing}
      />

      <DesignerBottomPanel
        panelOpen={panelOpen}
        stepLabel={String(safeIndex + 1).padStart(2, "0")}
        totalLabel={String(total).padStart(2, "0")}
        currentLabel={current?.label ?? "—"}
        canGoPrev={safeIndex > 0}
        canGoNext={canGoNext()}
        panelBodyRef={panelBodyRef}
        panelInnerRef={panelInnerRef}
        stepContentRef={stepContentRef}
        chevronRef={chevronRef}
        onTogglePanel={() => setPanelOpen((open) => !open)}
        onPrev={goPrev}
        onNext={goNext}
        onOpenMenu={() => setMenuOpen(true)}
      >
        {current?.id === "material" && (
          <MaterialPanel
            value={design.metal}
            options={materials}
            onChange={(metal) => patch({ metal })}
          />
        )}
        {current?.id === "gemstone" && (
          <GemstonePanel
            value={design.gemstone}
            options={gemstones}
            unavailable={certifiedStock}
            usedByOtherRing={new Set(draft.items.filter(({ id }) => id !== activeItem.id).map(({ design }) => design.gemstone))}
            onChange={(gemstone) => patch({ gemstone })}
          />
        )}
        {current?.id === "size" && (
          <SizePanel value={design.size} onChange={(size) => patch({ size })} />
        )}
        {current?.id === "package" && (
          <PackagePanel design={design} onChange={choosePackage} onBenefitsChange={patch} />
        )}
        {current?.id === "ready" && (
          <ReadyPanel
            complete={complete}
            issues={validation.issues}
            generating={generating}
            onGenerate={() => handleOpenReview("cart")}
            onContinueToOrder={() => handleOpenReview("order")}
          />
        )}
      </DesignerBottomPanel>

      <ComponentsMenu
        open={menuOpen}
        rings={rings}
        activeRingId={activeRingId}
        groups={groups.map((group) => ({
          ...group,
          components: group.components.map((component) => ({
            ...component,
            value: summaryFor(design, component.id, materials, gemstones),
            swatch: swatchFor(design, component.id, materials, gemstones) ?? undefined,
          })),
        }))}
        currentId={current?.id}
        onSelectRing={selectRing}
        onSelect={jumpTo}
        onClose={closeMenu}
      />

      {codeOpen ? (
        <DesignCodeModal
          action={reviewAction}
          draft={draft}
          priceLabel={priceLabel}
          confirming={generating}
          error={generateError}
          onClose={handleCloseModal}
          onConfirm={() => {
            if (reviewAction === "cart") {
              void handleConfirm();
            } else {
              void handleContinueToOrder();
            }
          }}
        />
      ) : null}

      {syncPromptOpen && syncToken ? (
        <CartSyncDialog
          itemCount={savedCartItemCount}
          syncToken={syncToken}
          onClose={() => setSyncPromptOpen(false)}
        />
      ) : null}

      {addRingOpen ? (
        <AddRingPicker
          firstProductId={draft.items[0].design.productId}
          onClose={() => setAddRingOpen(false)}
          onSelectProduct={handleAddRing}
        />
      ) : null}
    </div>
  );
}
