"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Fingerprint,
  Heart,
  Info,
  Menu,
  Mic,
  Minus,
  Plus,
  Ruler,
  X,
} from "lucide-react";
import {
  BIO_OPTIONS,
  GEMSTONE_OPTIONS,
  METAL_OPTIONS,
  SIZE_METRICS,
  SIZE_OPTIONS,
  buildDesignCode,
  defaultRingDesign,
  designToStudioConfig,
  estimateDesignPrice,
  formatVnd,
  getEngravableFromPackage,
  isDesignComplete,
  packageLabel,
  packageNeedsEngraving,
  type BioOption,
  type EngravableBio,
  type EngravingPlacement,
  type MetalOption,
  type RingDesign,
  type RingSize,
  type StoneOption,
} from "@/components/shop-3d/ring-studio-config";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP);

const PANEL_CHROME = 56;
const PANEL_DURATION = 0.55;
const PANEL_EASE = "power3.inOut";

/** Map panel body height → ring scale / lift (canvas stays full-bleed). */
function ringMotionForPanelHeight(bodyH: number, viewportH: number) {
  const panelH = PANEL_CHROME + bodyH;
  const t = gsap.utils.clamp(0, 1, panelH / (viewportH * 0.52));
  return {
    scale: gsap.utils.interpolate(1.16, 0.78, t),
    y: gsap.utils.interpolate(0, 0.42, t),
  };
}

const RingEditorCanvas = dynamic(
  () =>
    import("@/components/shop-3d/ring-editor-canvas").then(
      (mod) => mod.RingEditorCanvas,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#e8e8e8]">
        <span className="font-sans text-[10px] tracking-[0.28em] text-neutral-500 uppercase">
          Loading 3D preview…
        </span>
      </div>
    ),
  },
);

type ComponentId =
  | "material"
  | "gemstone"
  | "size"
  | "package"
  | "engrave-source"
  | "placement"
  | "adjust";

type ComponentGroupId = "specs" | "package" | "engraving";

type DesignerComponent = {
  id: ComponentId;
  label: string;
  group: ComponentGroupId;
};

type ComponentGroup = {
  id: ComponentGroupId;
  label: string;
  components: DesignerComponent[];
};

type RingDesignerProps = {
  productId: string;
  productName: string;
  basePrice: number;
};

const BIO_ICONS = {
  fingerprint: Fingerprint,
  heartbeat: Heart,
  soundwave: Mic,
} as const;

const GROUP_LABELS: Record<ComponentGroupId, string> = {
  specs: "Specs",
  package: "Choose Package",
  engraving: "Customize Engraving",
};

function buildComponentGroups(design: RingDesign): ComponentGroup[] {
  const groups: ComponentGroup[] = [
    {
      id: "specs",
      label: GROUP_LABELS.specs,
      components: [
        { id: "material", label: "Material", group: "specs" },
        { id: "gemstone", label: "Gemstone", group: "specs" },
        { id: "size", label: "Ring Size", group: "specs" },
      ],
    },
    {
      id: "package",
      label: GROUP_LABELS.package,
      components: [{ id: "package", label: "Biometrics", group: "package" }],
    },
  ];

  if (packageNeedsEngraving(design.package)) {
    const engraving: DesignerComponent[] = [];
    if (getEngravableFromPackage(design.package).length === 2) {
      engraving.push({
        id: "engrave-source",
        label: "Engraving Source",
        group: "engraving",
      });
    }
    engraving.push(
      { id: "placement", label: "Placement", group: "engraving" },
      { id: "adjust", label: "Adjust", group: "engraving" },
    );
    groups.push({
      id: "engraving",
      label: GROUP_LABELS.engraving,
      components: engraving,
    });
  }

  return groups;
}

function flattenComponents(groups: ComponentGroup[]): DesignerComponent[] {
  return groups.flatMap((g) => g.components);
}

function swatchFor(design: RingDesign, id: ComponentId): string | null {
  switch (id) {
    case "material":
      return METAL_OPTIONS.find((m) => m.id === design.metal)?.swatch ?? null;
    case "gemstone":
      return (
        GEMSTONE_OPTIONS.find((g) => g.id === design.gemstone)?.swatch ?? null
      );
    case "size":
      return "#1a2332";
    case "package":
      return design.package.length > 0 ? "#c4a574" : "#e5e5e5";
    case "engrave-source":
      return design.engravingSource ? "#c4a574" : "#e5e5e5";
    case "placement":
      return design.placement === "inner" ? "#1a2332" : "#d4d4d4";
    case "adjust":
      return "#c4a574";
    default:
      return null;
  }
}

function summaryFor(design: RingDesign, id: ComponentId): string {
  switch (id) {
    case "material":
      return METAL_OPTIONS.find((m) => m.id === design.metal)?.label ?? "";
    case "gemstone":
      return (
        GEMSTONE_OPTIONS.find((g) => g.id === design.gemstone)?.label ?? ""
      );
    case "size":
      return `Size ${design.size}`;
    case "package":
      return packageLabel(design.package);
    case "engrave-source": {
      if (!design.engravingSource) return "Choose one";
      return (
        BIO_OPTIONS.find((b) => b.id === design.engravingSource)?.label ?? ""
      );
    }
    case "placement":
      return design.placement === "outer" ? "Outer Band" : "Inner Band";
    case "adjust":
      return `${Math.round(design.transform.orbit)}° · ${Math.round(design.transform.scale * 100)}%`;
    default:
      return "";
  }
}

export function RingDesigner({
  productId,
  productName,
  basePrice,
}: RingDesignerProps) {
  const [design, setDesign] = useState<RingDesign>(() =>
    defaultRingDesign(productId),
  );
  const [componentIndex, setComponentIndex] = useState(0);
  const [panelOpen, setPanelOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const panelBodyRef = useRef<HTMLDivElement>(null);
  const panelInnerRef = useRef<HTMLDivElement>(null);
  const chevronRef = useRef<HTMLSpanElement>(null);
  const panelHeightRef = useRef(0);
  const ringMotionRef = useRef({ scale: 1.16, y: 0 });
  const rootRef = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => buildComponentGroups(design), [design]);
  const components = useMemo(() => flattenComponents(groups), [groups]);
  const total = components.length;
  const safeIndex = Math.min(componentIndex, Math.max(0, total - 1));
  const current = components[safeIndex];

  useEffect(() => {
    if (componentIndex > total - 1) {
      setComponentIndex(Math.max(0, total - 1));
    }
  }, [componentIndex, total]);

  const studioConfig = useMemo(() => designToStudioConfig(design), [design]);
  const priceLabel = formatVnd(estimateDesignPrice(basePrice, design));
  const complete = isDesignComplete(design);
  const designCode = useMemo(() => buildDesignCode(design), [design]);
  const engravable = getEngravableFromPackage(design.package);

  // Smooth grow/shrink for step changes + collapse/expand
  useLayoutEffect(() => {
    const body = panelBodyRef.current;
    const inner = panelInnerRef.current;
    const root = rootRef.current;
    if (!body || !inner || !root) return;

    gsap.killTweensOf(body);

    const vh = root.clientHeight || window.innerHeight;
    const from = panelHeightRef.current;
    const maxH = Math.round(vh * 0.62);
    const natural = panelOpen ? inner.scrollHeight : 0;
    const target = panelOpen ? Math.min(natural, maxH) : 0;

    const applyMotion = (bodyH: number) => {
      panelHeightRef.current = bodyH;
      const m = ringMotionForPanelHeight(bodyH, vh);
      ringMotionRef.current.scale = m.scale;
      ringMotionRef.current.y = m.y;
    };

    if (Math.abs(from - target) < 0.5) {
      gsap.set(body, { height: target });
      body.style.overflowY = panelOpen && natural > maxH ? "auto" : "hidden";
      applyMotion(target);
      return;
    }

    body.style.overflowY = "hidden";

    // Height tween drives ring scale/lift every frame — canvas size stays fixed
    gsap.fromTo(
      body,
      { height: from },
      {
        height: target,
        duration: PANEL_DURATION,
        ease: PANEL_EASE,
        overwrite: true,
        onUpdate: () => {
          const h = Number(gsap.getProperty(body, "height")) || 0;
          applyMotion(h);
        },
        onComplete: () => {
          panelHeightRef.current = target;
          gsap.set(body, { height: target });
          body.style.overflowY =
            panelOpen && natural > maxH ? "auto" : "hidden";
          applyMotion(target);
        },
      },
    );

    return () => {
      gsap.killTweensOf(body);
    };
  }, [panelOpen, current?.id, design.package.length]);

  // Chevron rotate on collapse / expand
  useLayoutEffect(() => {
    const chevron = chevronRef.current;
    if (!chevron) return;
    gsap.to(chevron, {
      rotation: panelOpen ? 0 : 180,
      duration: 0.4,
      ease: "power2.inOut",
      overwrite: true,
    });
  }, [panelOpen]);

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

  const handleGenerate = () => {
    if (!complete) return;
    setCodeOpen(true);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(designCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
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
      className="relative h-dvh overflow-hidden bg-[#e8e8e8] text-neutral-900"
    >
      {/* Full-viewport 3D stage — never resizes with the panel */}
      <div className="absolute inset-0 z-0">
        <RingEditorCanvas
          config={studioConfig}
          motionRef={ringMotionRef}
          className="h-full! w-full!"
        />
      </div>

      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between px-5 pt-5 md:px-8 md:pt-7">
        <div className="pointer-events-auto max-w-[min(100%,22rem)]">
          <Link
            href="/collection"
            className="mb-3 inline-flex items-center gap-1 font-sans text-[10px] tracking-[0.2em] text-neutral-500 uppercase transition-colors hover:text-neutral-800"
          >
            <ChevronLeft size={14} />
            Collection
          </Link>
          <h1 className="font-sans text-base font-medium tracking-tight text-neutral-900 md:text-lg">
            {productName}
          </h1>
          <p className="mt-0.5 font-sans text-sm text-neutral-700">{priceLabel}</p>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={!complete}
          className={cn(
            "pointer-events-auto rounded-full border px-5 py-2.5 font-sans text-sm font-medium transition-colors",
            complete
              ? "border-neutral-900 bg-white text-neutral-900 hover:bg-neutral-900 hover:text-white"
              : "cursor-not-allowed border-neutral-300 bg-white/70 text-neutral-400",
          )}
        >
          Generate Code
        </button>
      </header>

      <div className="absolute inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white shadow-[0_-8px_40px_rgba(0,0,0,0.06)]">
        <div
          className="relative flex shrink-0 items-center justify-between px-4 md:px-6"
          style={{ height: PANEL_CHROME }}
        >
          <button
            type="button"
            aria-label={panelOpen ? "Collapse panel" : "Expand panel"}
            onClick={() => setPanelOpen((o) => !o)}
            className="flex size-9 items-center justify-center rounded-full border border-neutral-200 text-neutral-700 transition-colors hover:border-neutral-400"
          >
            <span ref={chevronRef} className="inline-flex origin-center">
              <ChevronDown size={18} />
            </span>
          </button>

          <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-3">
            <button
              type="button"
              aria-label="Previous component"
              onClick={goPrev}
              disabled={safeIndex === 0}
              className="flex size-8 items-center justify-center text-neutral-800 disabled:text-neutral-300"
            >
              <ChevronLeft size={22} />
            </button>
            <span className="min-w-40 text-center font-sans text-sm font-medium text-neutral-900">
              {current?.label ?? "—"} {safeIndex + 1}/{total}
            </span>
            <button
              type="button"
              aria-label="Next component"
              onClick={goNext}
              disabled={!canGoNext()}
              className="flex size-8 items-center justify-center text-neutral-800 disabled:text-neutral-300"
            >
              <ChevronRight size={22} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="inline-flex items-center gap-2 rounded-full border border-neutral-200 px-3.5 py-2 font-sans text-sm text-neutral-800 transition-colors hover:border-neutral-400"
          >
            <Menu size={16} />
            Menu
          </button>
        </div>

        <div
          ref={panelBodyRef}
          className="overflow-hidden"
          style={{ height: 0 }}
        >
          <div ref={panelInnerRef} className="px-5 pb-5 md:px-10">
            {current?.id === "material" && (
              <MaterialPanel
                value={design.metal}
                onChange={(metal) => patch({ metal })}
              />
            )}
            {current?.id === "gemstone" && (
              <GemstonePanel
                value={design.gemstone}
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
          </div>
        </div>
      </div>

      <ComponentsMenu
        open={menuOpen}
        groups={groups}
        design={design}
        currentId={current?.id}
        onSelect={jumpTo}
        onClose={() => setMenuOpen(false)}
      />

      {codeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
            <button
              type="button"
              aria-label="Close"
              onClick={() => setCodeOpen(false)}
              className="absolute top-4 right-4 flex size-8 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100"
            >
              <X size={18} />
            </button>
            <p className="font-sans text-[10px] tracking-[0.3em] text-neutral-500 uppercase">
              Design code
            </p>
            <h2 className="mt-2 font-serif text-2xl text-neutral-900">
              Ready for the app
            </h2>
            <p className="mt-2 font-sans text-sm leading-relaxed text-neutral-600">
              Paste this code in the BioRing mobile app to load your design.
            </p>
            <div className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-4">
              <code className="block break-all font-mono text-sm tracking-wide text-neutral-900">
                {designCode}
              </code>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1a2332] px-6 py-3.5 font-sans text-sm font-medium tracking-wide text-white uppercase transition-opacity hover:opacity-90"
            >
              <Copy size={16} />
              {copied ? "Copied" : "Copy code"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ComponentsMenu({
  open,
  groups,
  design,
  currentId,
  onSelect,
  onClose,
}: {
  open: boolean;
  groups: ComponentGroup[];
  design: RingDesign;
  currentId?: ComponentId;
  onSelect: (id: ComponentId) => void;
  onClose: () => void;
}) {
  const [present, setPresent] = useState(open);
  const rootRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const count = groups.reduce((n, g) => n + g.components.length, 0);

  useEffect(() => {
    if (open) setPresent(true);
  }, [open]);

  useGSAP(
    () => {
      if (!present) return;
      const overlay = overlayRef.current;
      const sheet = sheetRef.current;
      if (!overlay || !sheet) return;

      if (open) {
        gsap.set(overlay, { opacity: 0 });
        gsap.set(sheet, { yPercent: 100 });
        gsap.to(overlay, {
          opacity: 1,
          duration: 0.35,
          ease: "power2.out",
        });
        gsap.to(sheet, {
          yPercent: 0,
          duration: 0.5,
          ease: "power3.out",
        });
        gsap.fromTo(
          sheet.querySelectorAll("[data-menu-item]"),
          { opacity: 0, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.35,
            stagger: 0.028,
            delay: 0.12,
            ease: "power2.out",
          },
        );
      } else {
        gsap.to(overlay, {
          opacity: 0,
          duration: 0.28,
          ease: "power2.in",
        });
        gsap.to(sheet, {
          yPercent: 100,
          duration: 0.4,
          ease: "power3.in",
          onComplete: () => setPresent(false),
        });
      }
    },
    { dependencies: [open, present], scope: rootRef },
  );

  useEffect(() => {
    if (!present) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [present, onClose]);

  if (!present) return null;

  return (
    <div ref={rootRef} className="fixed inset-0 z-50 flex flex-col justify-end">
      <button
        ref={overlayRef}
        type="button"
        aria-label="Dismiss menu"
        className="absolute inset-0 bg-black/45 backdrop-blur-[3px]"
        onClick={onClose}
      />
      <div
        ref={sheetRef}
        className="relative max-h-[78vh] overflow-y-auto rounded-t-3xl bg-white px-6 pt-6 pb-10 shadow-2xl will-change-transform md:px-10"
      >
        <div className="mb-8 flex items-start justify-between">
          <div className="flex items-baseline gap-3">
            <h2 className="font-sans text-lg font-semibold tracking-wide text-neutral-900 uppercase">
              Components
            </h2>
            <span className="font-sans text-lg text-neutral-400">{count}</span>
          </div>
          <button
            type="button"
            aria-label="Close components"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-full border border-neutral-200 text-neutral-700 hover:border-neutral-400"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-col gap-10">
          {groups.map((group) => (
            <section key={group.id}>
              <h3 className="mb-4 font-sans text-xs font-semibold tracking-[0.2em] text-neutral-900 uppercase">
                {group.label}
              </h3>
              <ul className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.components.map((comp) => {
                  const active = comp.id === currentId;
                  const swatch = swatchFor(design, comp.id);
                  return (
                    <li key={comp.id} data-menu-item>
                      <button
                        type="button"
                        onClick={() => onSelect(comp.id)}
                        className="flex w-full items-center gap-3 text-left"
                      >
                        <span
                          className="size-7 shrink-0 rounded-full border border-black/10 shadow-inner"
                          style={{ backgroundColor: swatch ?? "#e5e5e5" }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-sans text-sm text-neutral-900">
                            {comp.label}
                          </span>
                          <span className="block truncate font-sans text-xs text-neutral-500">
                            {summaryFor(design, comp.id)}
                          </span>
                        </span>
                        {active && (
                          <Check
                            size={16}
                            className="shrink-0 text-neutral-900"
                            strokeWidth={2.5}
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <div className="mt-10 border-t border-neutral-100 pt-5">
          <Link
            href="/collection"
            className="font-sans text-sm text-neutral-600 transition-colors hover:text-neutral-900"
          >
            Change ring model
          </Link>
        </div>
      </div>
    </div>
  );
}

function MaterialPanel({
  value,
  onChange,
}: {
  value: MetalOption;
  onChange: (metal: MetalOption) => void;
}) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center pt-2 pb-1">
      <div className="flex flex-wrap justify-center gap-5">
        {METAL_OPTIONS.map((metal) => {
          const selected = value === metal.id;
          return (
            <button
              key={metal.id}
              type="button"
              onClick={() => onChange(metal.id)}
              className="group flex flex-col items-center gap-2"
            >
              <span
                className={cn(
                  "relative flex size-12 items-center justify-center rounded-full border-2 transition-all",
                  selected
                    ? "border-neutral-900"
                    : "border-transparent group-hover:border-neutral-300",
                )}
              >
                <span
                  className="size-9 rounded-full shadow-inner"
                  style={{ backgroundColor: metal.swatch }}
                />
              </span>
              <span
                className={cn(
                  "min-h-4 font-sans text-xs",
                  selected
                    ? "font-medium text-neutral-900"
                    : "text-transparent",
                )}
              >
                {metal.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function GemstonePanel({
  value,
  onChange,
}: {
  value: StoneOption;
  onChange: (stone: StoneOption) => void;
}) {
  return (
    <div className="mx-auto flex max-w-3xl flex-wrap justify-center gap-2 pt-4">
      {GEMSTONE_OPTIONS.map((gem) => {
        const selected = value === gem.id;
        return (
          <button
            key={gem.id}
            type="button"
            onClick={() => onChange(gem.id)}
            className={cn(
              "inline-flex items-center gap-2.5 rounded-full border px-5 py-3 font-sans text-sm transition-colors",
              selected
                ? "border-neutral-900 bg-neutral-900 text-white"
                : "border-neutral-200 text-neutral-700 hover:border-neutral-400",
            )}
          >
            <span
              className="size-4 rounded-full border border-black/10"
              style={{ backgroundColor: gem.swatch }}
            />
            {gem.label}
          </button>
        );
      })}
    </div>
  );
}

function SizePanel({
  value,
  onChange,
}: {
  value: RingSize;
  onChange: (size: RingSize) => void;
}) {
  const sizeIdx = SIZE_OPTIONS.indexOf(value);
  const metrics = SIZE_METRICS[value];

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-5 pt-2">
      <div className="flex items-center justify-center gap-6">
        <button
          type="button"
          aria-label="Decrease size"
          disabled={sizeIdx <= 0}
          onClick={() => onChange(SIZE_OPTIONS[Math.max(0, sizeIdx - 1)])}
          className="flex size-11 items-center justify-center rounded-full border border-neutral-200 text-neutral-800 disabled:opacity-30"
        >
          <Minus size={18} />
        </button>
        <div className="min-w-32 text-center">
          <p className="font-serif text-2xl text-neutral-900">Size {value}</p>
          <p className="mt-1 font-sans text-xs text-neutral-500">
            {metrics.cir} cir. / {metrics.dia} dia.
          </p>
        </div>
        <button
          type="button"
          aria-label="Increase size"
          disabled={sizeIdx >= SIZE_OPTIONS.length - 1}
          onClick={() =>
            onChange(
              SIZE_OPTIONS[Math.min(SIZE_OPTIONS.length - 1, sizeIdx + 1)],
            )
          }
          className="flex size-11 items-center justify-center rounded-full border border-neutral-200 text-neutral-800 disabled:opacity-30"
        >
          <Plus size={18} />
        </button>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {SIZE_OPTIONS.map((size) => {
          const selected = value === size;
          return (
            <button
              key={size}
              type="button"
              onClick={() => onChange(size)}
              className={cn(
                "rounded-full px-4 py-2 font-sans text-sm transition-colors",
                selected
                  ? "bg-[#1a2332] text-white"
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200",
              )}
            >
              {size}
            </button>
          );
        })}
      </div>

      <Link
        href="/collection"
        className="inline-flex items-center gap-2 rounded-full border border-neutral-200 px-4 py-2.5 font-sans text-sm text-neutral-700 transition-colors hover:border-neutral-400 hover:text-neutral-900"
      >
        <Ruler size={16} className="text-neutral-500" />
        Do not know your ring size?
        <ChevronRight size={16} className="text-neutral-400" />
      </Link>
    </div>
  );
}

function PackagePanel({
  design,
  onToggle,
}: {
  design: RingDesign;
  onToggle: (id: BioOption) => void;
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pt-2">
      <div className="flex items-start gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3">
        <Info size={16} className="mt-0.5 shrink-0 text-neutral-500" />
        <p className="font-sans text-sm leading-relaxed text-neutral-600">
          Select one or more biometrics. Fingerprint and SoundWave can be
          engraved on the ring — if both are selected, choose which one to
          engrave next. Heartbeat is for your memory experience only.
        </p>
      </div>

      <ul className="flex flex-col gap-2">
        {BIO_OPTIONS.map((bio) => {
          const Icon = BIO_ICONS[bio.id];
          const checked = design.package.includes(bio.id);
          return (
            <li key={bio.id}>
              <button
                type="button"
                onClick={() => onToggle(bio.id)}
                className={cn(
                  "flex w-full items-center gap-4 rounded-2xl border px-4 py-3.5 text-left transition-colors",
                  checked
                    ? "border-neutral-900 bg-white"
                    : "border-neutral-200 hover:border-neutral-400",
                )}
              >
                <span
                  className={cn(
                    "flex size-10 items-center justify-center rounded-xl",
                    checked
                      ? "bg-[#1a2332] text-white"
                      : "bg-neutral-100 text-neutral-700",
                  )}
                >
                  <Icon size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-sans text-sm font-medium text-neutral-900">
                    {bio.label}
                  </span>
                  <span className="mt-0.5 block font-sans text-xs text-neutral-500">
                    {bio.description}
                  </span>
                </span>
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-md border",
                    checked
                      ? "border-[#c4a574] bg-[#c4a574] text-white"
                      : "border-neutral-300",
                  )}
                >
                  {checked && <Check size={14} strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EngraveSourcePanel({
  engravable,
  value,
  onChange,
}: {
  engravable: EngravableBio[];
  value: EngravableBio | null;
  onChange: (source: EngravableBio) => void;
}) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 pt-4">
      <p className="text-center font-sans text-sm text-neutral-600">
        You selected both FingerPrint and SoundWave. Choose which one to
        engrave on the ring.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {engravable.map((id) => {
          const selected = value === id;
          const label = BIO_OPTIONS.find((b) => b.id === id)?.label ?? id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={cn(
                "rounded-full border px-5 py-3 font-sans text-sm transition-colors",
                selected
                  ? "border-neutral-900 bg-neutral-900 text-white"
                  : "border-neutral-200 text-neutral-700 hover:border-neutral-400",
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PlacementPanel({
  value,
  onChange,
}: {
  value: EngravingPlacement;
  onChange: (placement: EngravingPlacement) => void;
}) {
  return (
    <div className="mx-auto grid max-w-xl grid-cols-2 gap-3 pt-4">
      {(
        [
          { id: "outer", label: "Outer Band", hint: "Visible mark" },
          { id: "inner", label: "Inner Band", hint: "Private mark" },
        ] as const
      ).map((opt) => {
        const selected = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={cn(
              "rounded-2xl border px-4 py-5 text-left transition-colors",
              selected
                ? "border-transparent bg-[#1a2332] text-white"
                : "border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400",
            )}
          >
            <span className="block font-sans text-sm font-medium">
              {opt.label}
            </span>
            <span
              className={cn(
                "mt-1 block font-sans text-xs",
                selected ? "text-white/70" : "text-neutral-500",
              )}
            >
              {opt.hint}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function AdjustPanel({
  transform,
  onChange,
}: {
  transform: RingDesign["transform"];
  onChange: (key: "orbit" | "scale" | "rotate", value: number) => void;
}) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl bg-neutral-50 px-5 py-5">
      <SliderRow
        label="Orbit"
        valueLabel={`${Math.round(transform.orbit)} deg`}
        min={0}
        max={360}
        step={1}
        value={transform.orbit}
        onChange={(v) => onChange("orbit", v)}
      />
      <SliderRow
        label="Scale"
        valueLabel={`${Math.round(transform.scale * 100)}%`}
        min={0.5}
        max={1.5}
        step={0.01}
        value={transform.scale}
        onChange={(v) => onChange("scale", v)}
      />
      <SliderRow
        label="Rotate"
        valueLabel={`${Math.round(transform.rotate)} deg`}
        min={-180}
        max={180}
        step={1}
        value={transform.rotate}
        onChange={(v) => onChange("rotate", v)}
        className="mb-0"
      />
    </div>
  );
}

function SliderRow({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
  className,
}: {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  className?: string;
}) {
  return (
    <div className={cn("mb-5", className)}>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="font-sans text-[10px] tracking-[0.22em] text-neutral-500 uppercase">
          {label}
        </span>
        <span className="font-serif text-lg text-neutral-900">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-neutral-200 accent-[#c4a574]"
      />
    </div>
  );
}
