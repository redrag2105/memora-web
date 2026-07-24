"use client";

import {
  BIO_OPTIONS,
  GEMSTONE_OPTIONS,
  METAL_OPTIONS,
  packageLabel,
  packageNeedsEngraving,
  getEngravableFromPackage,
  type RingDesign,
} from "@/components/shop-3d/ring-studio-config";

export type ComponentId =
  | "material"
  | "gemstone"
  | "size"
  | "package"
  | "engrave-source"
  | "placement"
  | "adjust"
  | "ready";

export type ComponentGroupId = "specs" | "package" | "engraving" | "handoff";

export type DesignerComponent = {
  id: ComponentId;
  label: string;
  group: ComponentGroupId;
};

export type ComponentGroup = {
  id: ComponentGroupId;
  label: string;
  components: DesignerComponent[];
};

const GROUP_LABELS: Record<ComponentGroupId, string> = {
  specs: "Specs",
  package: "Choose Package",
  engraving: "Customize Engraving",
  handoff: "Design Code",
};

export function buildComponentGroups(design: RingDesign): ComponentGroup[] {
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

  groups.push({
    id: "handoff",
    label: GROUP_LABELS.handoff,
    components: [{ id: "ready", label: "All Set", group: "handoff" }],
  });

  return groups;
}

export function flattenComponents(
  groups: ComponentGroup[],
): DesignerComponent[] {
  return groups.flatMap((g) => g.components);
}

export function swatchFor(
  design: RingDesign,
  id: ComponentId,
): string | null {
  switch (id) {
    case "material":
      return METAL_OPTIONS.find((m) => m.id === design.metal)?.swatch ?? null;
    case "gemstone":
      return (
        GEMSTONE_OPTIONS.find((g) => g.id === design.gemstone)?.swatch ?? null
      );
    case "size":
      return "#1a3340";
    case "package":
      return design.package.length > 0 ? "#c9ad7a" : "#f2ece3";
    case "engrave-source":
      return design.engravingSource ? "#c9ad7a" : "#f2ece3";
    case "placement":
      return design.placement === "inner" ? "#1a3340" : "#dcc9a0";
    case "adjust":
      return "#c9ad7a";
    case "ready":
      return "#c9ad7a";
    default:
      return null;
  }
}

export function summaryFor(design: RingDesign, id: ComponentId): string {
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
    case "ready":
      return "Ready for app";
    default:
      return "";
  }
}

export function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Dial local angle (deg) for node i — 0° = east / focus. */
export function nodeAngleDeg(index: number, total: number) {
  if (total <= 0) return 0;
  return (index / total) * 360;
}

export function dialRotationForIndex(index: number, total: number) {
  return -nodeAngleDeg(index, total);
}
