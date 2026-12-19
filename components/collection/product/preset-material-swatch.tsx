import { presetMetalPreviewColor } from "@/lib/catalog/ring-model-options";
import { Check } from "lucide-react";
import type { StudioRing } from "@/lib/catalog/studio-retail";

export function PresetMaterialSwatch({ name, code }: { name: string; code?: StudioRing["variants"][number]["materialCode"] }) {
  return <i aria-hidden data-material={code} className="relative"
    style={{ color: presetMetalPreviewColor(name, code) }}><Check size={13} /></i>;
}
