import { encodeHandoffStones } from "./preset-configuration.ts";
import type { PresetStudioTool } from "./preset-studio-handoff.ts";
import type { StudioConfigurationSnapshot } from "./studio-draft.ts";
import { studioSizeNumber } from "./studio-size.ts";

export function handoffFieldValue(tool: PresetStudioTool, configuration: StudioConfigurationSnapshot) {
  switch (tool) {
    case "material": return configuration.variantId;
    case "size": return String(studioSizeNumber(configuration.size));
    case "gemstone": return JSON.stringify([configuration.variantId, encodeHandoffStones([...configuration.stones].sort((a, b) => a.slotNumber - b.slotNumber))]);
    case "package": return JSON.stringify([configuration.package, configuration.includeMemory]);
  }
}

export function needsHandoffReview(tool: PresetStudioTool, current: StudioConfigurationSnapshot, initial: StudioConfigurationSnapshot,
  valid: boolean, confirmed?: string) {
  if (!valid) return true;
  const actual = handoffFieldValue(tool, current);
  return actual === handoffFieldValue(tool, initial) && actual !== confirmed;
}
