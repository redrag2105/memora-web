import type { z } from "zod";
import type { studioDraftStep } from "./studio-draft.ts";

export type StudioStep = z.infer<typeof studioDraftStep>;
export type GemstoneCatalogStatus = "loading" | "unavailable" | "ready";
export type StudioConfigurationIssue = {
  message: string;
  priceLabel: string;
  step: Exclude<StudioStep, "ready">;
  action: string;
};

const issues = {
  missingMaterial: { message: "Choose an available material.", priceLabel: "Complete configuration to see price",
    step: "material", action: "Review material" },
  outOfStock: { message: "This material is out of stock. Choose another material.", priceLabel: "Complete configuration to see price",
    step: "material", action: "Review material" },
  checkingGemstones: { message: "Checking gemstone options for this design.", priceLabel: "Checking gemstone options…",
    step: "gemstone", action: "Review gemstone" },
  gemstonesUnavailable: { message: "Gemstone options are temporarily unavailable.", priceLabel: "Gemstone options unavailable",
    step: "gemstone", action: "Review gemstone" },
  incompatibleGemstone: { message: "Review the selected gemstone for this material.", priceLabel: "Review gemstone to update price",
    step: "gemstone", action: "Review gemstone" },
  missingGemstone: { message: "Choose a gemstone for each required position.", priceLabel: "Review gemstone to update price",
    step: "gemstone", action: "Review gemstone" },
  invalidSize: { message: "Enter a ring size within the published range.", priceLabel: "Complete configuration to see price",
    step: "size", action: "Review ring size" },
  invalidPackage: { message: "Choose an available personalization package.", priceLabel: "Complete configuration to see price",
    step: "package", action: "Review personalization" },
} satisfies Record<string, StudioConfigurationIssue>;

export function studioConfigurationIssue({ material, gemstones, incompatible, missingRequired, validSize, validPackage }: {
  material: "missing" | "out-of-stock" | "ready";
  gemstones: GemstoneCatalogStatus;
  incompatible: boolean;
  missingRequired: boolean;
  validSize: boolean;
  validPackage: boolean;
}): StudioConfigurationIssue | undefined {
  if (material === "missing") return issues.missingMaterial;
  if (material === "out-of-stock") return issues.outOfStock;
  if (gemstones === "loading") return issues.checkingGemstones;
  if (gemstones === "unavailable") return issues.gemstonesUnavailable;
  if (incompatible) return issues.incompatibleGemstone;
  if (missingRequired) return issues.missingGemstone;
  if (!validSize) return issues.invalidSize;
  if (!validPackage) return issues.invalidPackage;
}
