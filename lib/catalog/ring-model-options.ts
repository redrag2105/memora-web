import { getMetalColor, type MetalOption, type StoneOption } from "@/components/shop-3d/ring-studio-config";

export function metalPreviewColor(name: string, materialCode?: string) {
  if (materialCode === "WG14K" || (inferMetalOption(name) === "white-gold" && /\b14\s*k\b/i.test(name))) return "#e4e3db";
  return getMetalColor(inferMetalOption(name));
}

const presetMetalColors: Record<MetalOption, string> = {
  "yellow-gold": "#c5a76a",
  "rose-gold": "#bf8d7c",
  "white-gold": "#dce1e7",
  platinum: "#aeb8c3",
};

export function presetMetalPreviewColor(name: string, materialCode?: string) {
  if (materialCode === "WG14K") return "#deddd5";
  if (materialCode?.startsWith("WG")) return presetMetalColors["white-gold"];
  if (materialCode?.startsWith("RG")) return presetMetalColors["rose-gold"];
  if (materialCode?.startsWith("YG")) return presetMetalColors["yellow-gold"];
  if (materialCode === "PT950") return presetMetalColors.platinum;
  return presetMetalColors[inferMetalOption(name)];
}

export function inferMetalOption(text: string): MetalOption {
  const value = text.toLowerCase();
  if (value.includes("rose") || value.includes("hồng") || value.includes("hong")) {
    return "rose-gold";
  }
  if (value.includes("platinum") || value.includes("bạch") || value.includes("bach")) {
    return "platinum";
  }
  if (
    value.includes("white") ||
    value.includes("silver") ||
    value.includes("bạc") ||
    value.includes("bac") ||
    value.includes("trắng") ||
    value.includes("trang")
  ) {
    return "white-gold";
  }
  return "yellow-gold";
}

export function inferStoneOption(text: string): StoneOption {
  const value = text.toLowerCase();
  if (
    value.includes("sapphire") ||
    value.includes("lam ngọc") ||
    value.includes("xanh dương")
  ) {
    return "sapphire";
  }
  if (
    value.includes("diamond") ||
    value.includes("kim cương") ||
    value.includes("kim cuong") ||
    value.includes("cz")
  ) {
    return "diamond";
  }
  // Colored stones still render as a set stone in 3D — prefer sapphire tint for greens/purples.
  if (
    value.includes("emerald") ||
    value.includes("amethyst") ||
    value.includes("lục") ||
    value.includes("tím") ||
    value.includes("tim")
  ) {
    return "sapphire";
  }
  return "diamond";
}
