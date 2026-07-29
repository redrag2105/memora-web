import type { CollectionProduct } from "@/components/collection/collection-data";
import type {
  MetalOption,
  RingStudioConfig,
  WidthOption,
} from "@/components/shop-3d/ring-studio-config";
import { inferStoneOption } from "@/lib/catalog/studio-options";

/** Map collection product copy → Ring Studio 3D preview config. */
export function collectionProductToStudioConfig(
  product: CollectionProduct,
): RingStudioConfig {
  const metalText = product.metal.toLowerCase();
  const engravingText = product.engraving.toLowerCase();
  const widthText = product.widthRange;

  let metal: MetalOption = "yellow-gold";
  if (metalText.includes("rose")) metal = "rose-gold";
  else if (metalText.includes("platinum")) metal = "platinum";
  else if (
    metalText.includes("silver") ||
    metalText.includes("white") ||
    metalText.includes("pale") ||
    metalText.includes("sterling")
  ) {
    metal = "white-gold";
  }

  let engraving: RingStudioConfig["engraving"] = "fingerprint";
  if (
    engravingText.includes("pulse") ||
    engravingText.includes("heartbeat") ||
    engravingText.includes("wave")
  ) {
    engraving = "pulse";
  } else if (
    engravingText.includes("voice") ||
    engravingText.includes("phrase") ||
    engravingText.includes("vow")
  ) {
    engraving = "voice";
  }

  let width: WidthOption = "classic";
  const firstWidth = Number.parseFloat(widthText);
  if (!Number.isNaN(firstWidth)) {
    if (firstWidth <= 2.5) width = "slim";
    else if (firstWidth >= 3.5) width = "bold";
  }

  const finishText = product.finish.toLowerCase();
  const finish: RingStudioConfig["finish"] = finishText.includes("brush")
    ? "brushed"
    : finishText.includes("matte") || finishText.includes("satin")
      ? "matte"
      : "polished";
  const stone = product.stoneLabel
    ? inferStoneOption(product.stoneLabel)
    : "none";

  return {
    modelUrl: product.model3dUrl,
    metal,
    metalColor: product.metalColor,
    finish,
    finishRoughness: product.finishRoughness,
    finishMetalness: product.finishMetalness,
    width,
    stone,
    stoneColor: product.stoneColor,
    stoneTransmission: product.stoneTransmission,
    stoneIor: product.stoneIor,
    stoneRoughness: product.stoneRoughness,
    stoneMetalness: product.stoneMetalness,
    engraving,
    engravingPlacement: engravingText.includes("inner") ? "inner" : "outer",
    engravingTransform: { orbit: 0.15, scale: 1, rotate: 0 },
  };
}
