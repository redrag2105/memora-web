import { presetMetalPreviewColor } from "@/lib/catalog/ring-model-options";
import type { StudioRing } from "@/lib/catalog/studio-retail";

export function PresetMaterialSwatch({ name, code }: { name: string; code?: StudioRing["variants"][number]["materialCode"] }) {
  return <i aria-hidden data-material={code} style={{ color: presetMetalPreviewColor(name, code) }} />;
}
