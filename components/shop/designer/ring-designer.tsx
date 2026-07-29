"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  defaultRingDesign,
  getEngravableFromPackage,
  isDesignComplete,
  type BioOption,
  type RingDesign,
} from "@/components/shop-3d/ring-studio-config";
import {
  buildComponentGroups,
  flattenComponents,
  type ComponentId,
} from "@/components/shop/atelier/designer-types";
import { createDesignDraft } from "@/lib/catalog/design-drafts";
import {
  buildStudioGemstoneOptions,
  buildStudioMaterialOptions,
  defaultCatalogRingDesign,
  designToCatalogStudioConfig,
  estimateCatalogDesignPrice,
  formatCatalogPrice,
} from "@/lib/catalog/studio-options";
import type { CatalogGemstone, CatalogMaterial } from "@/types/catalog";
import { ComponentsMenu } from "./components-menu";
import { DesignCodeModal } from "./design-code-modal";
import { DesignerBottomPanel } from "./designer-bottom-panel";
import { DesignerHeader } from "./designer-header";
import { DesignerStage } from "./designer-stage";
import {
  AdjustPanel,
  EngraveSourcePanel,
  GemstonePanel,
  MaterialPanel,
  PackagePanel,
  PlacementPanel,
  ReadyPanel,
  SizePanel,
} from "./panels";
import {
  useDesignerPanelMotion,
  useDesignerReveal,
} from "./use-designer-motion";
import { RING_MOTION_DEFAULT } from "./constants";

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
  const materials = useMemo(
    () => buildStudioMaterialOptions(availableMaterials),
    [availableMaterials],
  );
  const gemstones = useMemo(
    () => buildStudioGemstoneOptions(availableGemstones),
    [availableGemstones],
  );

  const [design, setDesign] = useState<RingDesign>(() =>
    availableMaterials?.length
      ? defaultCatalogRingDesign(productId, {
          materials: buildStudioMaterialOptions(availableMaterials),
          gemstones: buildStudioGemstoneOptions(availableGemstones),
          baseMaterialId,
        })
      : {
          ...defaultRingDesign(productId),
          gemstone: "diamond",
        },
  );
  // If options change or legacy "none" is selected, force a real stone.
  useEffect(() => {
    if (gemstones.length === 0) return;
    const valid = gemstones.some((g) => g.id === design.gemstone);
    if (!valid || design.gemstone === "none") {
      setDesign((prev) => ({ ...prev, gemstone: gemstones[0].id }));
    }
  }, [design.gemstone, gemstones]);
  const [componentIndex, setComponentIndex] = useState(0);
  const [panelOpen, setPanelOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [designCode, setDesignCode] = useState("");
  const [generateError, setGenerateError] = useState<string | null>(null);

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
  const ctaRef = useRef<HTMLButtonElement>(null);

  const groups = useMemo(
    () =>
      buildComponentGroups(design, {
        // Stones are required — always show the gemstone step.
        includeGemstone: true,
      }),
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
    () => designToCatalogStudioConfig(design, materials, gemstones, model3dUrl),
    [design, materials, gemstones, model3dUrl],
  );
  const priceLabel = formatCatalogPrice(
    estimateCatalogDesignPrice(
      basePrice,
      design,
      materials,
      gemstones,
      baseMaterialId,
    ),
  );
  const complete = isDesignComplete(design);
  const engravable = getEngravableFromPackage(design.package);

  useDesignerReveal({
    refs: {
      rootRef,
      headerRef,
      washRef,
      handStageRef,
      handImageRef,
      lightSweepRef,
      ctaRef,
      stepContentRef,
    },
    stepId: current?.id,
    complete,
  });

  useDesignerPanelMotion({
    panelOpen,
    stepId: current?.id,
    packageLength: design.package.length,
    rootRef,
    panelBodyRef,
    panelInnerRef,
    chevronRef,
    panelHeightRef,
  });

  const patch = (partial: Partial<RingDesign>) => {
    setDesign((prev) => {
      const next = { ...prev, ...partial };
      if (partial.package) {
        const nextEngravable = getEngravableFromPackage(partial.package);
        if (nextEngravable.length === 1) {
          next.engravingSource = nextEngravable[0];
        } else if (nextEngravable.length === 0) {
          next.engravingSource = null;
        } else if (
          next.engravingSource &&
          !nextEngravable.includes(next.engravingSource)
        ) {
          next.engravingSource = null;
        }
      }
      return next;
    });
  };

  const canGoNext = () => {
    if (!current) return false;
    if (safeIndex >= total - 1) return false;
    if (current.id === "package" && design.package.length === 0) return false;
    if (current.id === "engrave-source" && !design.engravingSource) return false;
    return true;
  };

  const goPrev = () => setComponentIndex((i) => Math.max(0, i - 1));
  const goNext = () => {
    if (!canGoNext()) return;
    setComponentIndex((i) => Math.min(total - 1, i + 1));
  };

  const jumpTo = (id: ComponentId) => {
    const idx = components.findIndex((c) => c.id === id);
    if (idx >= 0) {
      setComponentIndex(idx);
      setMenuOpen(false);
      setPanelOpen(true);
    }
  };

  const handleOpenReview = () => {
    if (!complete || generating) return;
    setDesignCode("");
    setGenerateError(null);
    setCopied(false);
    setCodeOpen(true);
  };

  const handleCopy = async () => {
    if (!designCode) return;
    try {
      await navigator.clipboard.writeText(designCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleConfirm = async () => {
    if (!complete || generating) return;
    setGenerating(true);
    setGenerateError(null);
    try {
      const result = await createDesignDraft(design);
      setDesignCode(result.designCode);
      setCopied(false);
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "Failed to generate design code",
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

  const toggleBio = (id: BioOption) => {
    const has = design.package.includes(id);
    const next = has
      ? design.package.filter((b) => b !== id)
      : [...design.package, id];
    patch({ package: next });
  };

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
        productName={productName}
        priceLabel={priceLabel}
        complete={complete}
        generating={generating}
        ctaRef={ctaRef}
        headerRef={headerRef}
        onGenerate={handleOpenReview}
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
        onTogglePanel={() => setPanelOpen((o) => !o)}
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
            onChange={(gemstone) => patch({ gemstone })}
          />
        )}
        {current?.id === "size" && (
          <SizePanel
            value={design.size}
            onChange={(size) => patch({ size })}
          />
        )}
        {current?.id === "package" && (
          <PackagePanel design={design} onToggle={toggleBio} />
        )}
        {current?.id === "engrave-source" && (
          <EngraveSourcePanel
            engravable={engravable}
            value={design.engravingSource}
            onChange={(engravingSource) => patch({ engravingSource })}
          />
        )}
        {current?.id === "placement" && (
          <PlacementPanel
            value={design.placement}
            onChange={(placement) => patch({ placement })}
          />
        )}
        {current?.id === "adjust" && (
          <AdjustPanel
            transform={design.transform}
            onChange={(key, value) =>
              patch({
                transform: { ...design.transform, [key]: value },
              })
            }
          />
        )}
        {current?.id === "ready" && (
          <ReadyPanel
            complete={complete}
            generating={generating}
            onGenerate={handleOpenReview}
          />
        )}
      </DesignerBottomPanel>

      <ComponentsMenu
        open={menuOpen}
        groups={groups}
        design={design}
        materials={materials}
        gemstones={gemstones}
        currentId={current?.id}
        onSelect={jumpTo}
        onClose={() => setMenuOpen(false)}
      />

      {codeOpen ? (
        <DesignCodeModal
          designCode={designCode || null}
          design={design}
          productName={productName}
          priceLabel={priceLabel}
          materials={materials}
          gemstones={gemstones}
          confirming={generating}
          error={generateError}
          copied={copied}
          onClose={handleCloseModal}
          onConfirm={() => {
            void handleConfirm();
          }}
          onCopy={() => {
            void handleCopy();
          }}
        />
      ) : null}
    </div>
  );
}
