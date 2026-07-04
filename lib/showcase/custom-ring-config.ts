import { SHOWCASE_RING_VARIANTS } from "./showcase-config";

export const CUSTOM_METALS = SHOWCASE_RING_VARIANTS.map((v) => ({
  id: v.id,
  name: v.name,
  swatch: v.colors.primary,
  priceAdd: v.id === "heritage-gold" ? 0 : v.id === "rose-essence" ? 120 : v.id === "platinum-veil" ? 380 : 220,
  colors: v.colors,
  tagline: v.tagline,
  specs: v.specs,
}));

export const CUSTOM_STONES = [
  { id: "diamond", label: "Diamond", color: "#f5f0e8", priceAdd: 0 },
  { id: "sapphire", label: "Sapphire", color: "#6b8cce", priceAdd: 180 },
  { id: "ruby", label: "Ruby", color: "#c45c5c", priceAdd: 160 },
  { id: "emerald", label: "Emerald", color: "#5a9a72", priceAdd: 200 },
] as const;

export const CUSTOM_BANDS = [
  { id: "slim", label: "Slim", width: "2.4 mm", scale: 0.86 },
  { id: "classic", label: "Classic", width: "3.2 mm", scale: 1 },
  { id: "bold", label: "Bold", width: "4.0 mm", scale: 1.14 },
] as const;

export const CUSTOM_SIZES = ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9"] as const;

export const CUSTOM_BASE_PRICE = 890;

export type CustomMetalId = (typeof CUSTOM_METALS)[number]["id"];
export type CustomStoneId = (typeof CUSTOM_STONES)[number]["id"];
export type CustomBandId = (typeof CUSTOM_BANDS)[number]["id"];

export function computeCustomPrice(
  metalId: CustomMetalId,
  stoneId: CustomStoneId,
  engraving: boolean,
  basePrice = CUSTOM_BASE_PRICE,
) {
  const metal = CUSTOM_METALS.find((m) => m.id === metalId)!;
  const stone = CUSTOM_STONES.find((s) => s.id === stoneId)!;
  return basePrice + metal.priceAdd + stone.priceAdd + (engraving ? 90 : 0);
}

export function getCustomSummary(
  metalId: CustomMetalId,
  stoneId: CustomStoneId,
  bandId: CustomBandId,
  size: string,
  engraving: boolean,
  basePrice = CUSTOM_BASE_PRICE,
  productName?: string,
) {
  const metal = CUSTOM_METALS.find((m) => m.id === metalId)!;
  const stone = CUSTOM_STONES.find((s) => s.id === stoneId)!;
  const band = CUSTOM_BANDS.find((b) => b.id === bandId)!;

  return {
    title: productName
      ? `${productName} · ${stone.label}`
      : `${metal.name} · ${stone.label}`,
    subtitle: `${metal.name} · ${band.label} band · US ${size}${engraving ? " · Voice wave" : ""}`,
    specs: [
      metal.specs[0],
      `${band.width} profile`,
      stone.label,
      engraving ? "Waveform engraving" : "Plain band",
    ],
    price: computeCustomPrice(metalId, stoneId, engraving, basePrice),
    colors: {
      ...metal.colors,
      gem: stone.color,
    },
    bandScale: band.scale,
  };
}
