import { notFound } from "next/navigation";
import { PublishedRingDesigner } from "@/components/shop/designer/published-ring-designer";
import { CustomDesignAccess } from "@/components/collection/product/custom-design-access";
import { gemstoneLimit } from "@/lib/catalog/gemstone-selection";
import {
  publicCatalogMaterialCodeSchema, publicRingPackageSchema, publicRingTemplateIdSchema,
} from "@/lib/catalog/public-catalog";
import { studioChapterSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { loadPublishedCollectionPieceMaterial, loadPublishedRing, loadPublishedRingAsset, loadStudioRing } from "@/server/catalog/published-ring";
import { compatiblePresetStone, decodePresetStones, encodePresetStones } from "@/lib/catalog/preset-configuration";
import { studioGemstonePositions } from "@/lib/catalog/studio-gemstones";
import { isStudioSize, studioSizeNumber } from "@/lib/catalog/studio-size";

type DesignProductPageProps = {
  params: Promise<{
    productId: string;
  }>;
  searchParams: Promise<{ collection?: string; material?: string; variant?: string; package?: string; stones?: string; size?: string; preset?: string; memory?: string }>;
};

function atelierStones(input: unknown, ring: StudioRing, variantId: string, seats: ReadonlySet<number>) {
  if (typeof input !== "string" || !seats.size || input.length > gemstoneLimit * 48) return;
  const pairs = input.split(",", gemstoneLimit + 1);
  if (pairs.length > gemstoneLimit) return;
  const selections = new Map<number, string>();
  for (const pair of pairs) {
    const match = /^(\d{1,8}):([\da-f-]{36})$/i.exec(pair);
    if (!match) return;
    const slotNumber = Number(match[1]);
    const optionId = match[2].toLowerCase();
    if (!seats.has(slotNumber) || selections.has(slotNumber) || !ring.standardStones?.some((stone) =>
      stone.variantId === variantId && stone.slotNumber === slotNumber && stone.optionId === optionId && stone.inStock === true)) return;
    selections.set(slotNumber, optionId);
  }
  return Array.from(selections, ([slotNumber, optionId]) => ({ slotNumber, optionId }));
}

export default async function DesignProductPage({
  params,
  searchParams,
}: DesignProductPageProps) {
  const { productId } = await params;
  if (!publicRingTemplateIdSchema.safeParse(productId).success) notFound();
  const query = await searchParams;
  const material = publicCatalogMaterialCodeSchema.safeParse(query.material).data;
  const variant = publicRingTemplateIdSchema.safeParse(query.variant).data?.toLowerCase();
  const chapter = studioChapterSchema.safeParse(query.collection).data;
  const ring = await loadPublishedRing(productId);
  if (!ring) notFound();
  const collection = chapter ? await loadPublishedCollectionPieceMaterial(chapter, ring) : null;
  if (collection?.state === "unavailable") throw new Error("Published collection unavailable");
  if (collection && collection.state !== "ready") notFound();
  const selectedMaterial = material ?? collection?.material.materialCode;
  const studioRing = await loadStudioRing(ring, chapter, selectedMaterial, { skipModel: true });
  const fromPreset = query.preset === "1";
  const handoff = new URLSearchParams({ preset: "1" });
  if (chapter) handoff.set("collection", chapter);
  const presetStones = fromPreset ? decodePresetStones(query.stones) : undefined;
  const chosen = (fromPreset ? !material : !selectedMaterial) && studioRing.variants.find(({ id }) => id === variant);
  if (chosen) {
    studioRing.defaultVariantId = chosen.id;
    const pack = publicRingPackageSchema.safeParse(query.package).data;
    if (fromPreset && chosen.inStock !== false) {
      handoff.set("variant", chosen.id);
      if (pack && studioRing.packages.includes(pack)) {
        studioRing.defaultPackage = pack;
        handoff.set("package", pack);
        if (pack !== "NONE" && query.memory === "1") {
          studioRing.defaultMemory = true;
          handoff.set("memory", "1");
        }
      }
      if (presetStones) {
        const positions = studioGemstonePositions(studioRing, chosen.id);
        studioRing.defaultStones = presetStones.filter((stone) => compatiblePresetStone(positions, stone));
        if (studioRing.defaultStones.length) handoff.set("stones", encodePresetStones(studioRing.defaultStones));
      }
      if (typeof query.size === "string" && query.size.length <= 15 && isStudioSize(query.size, chosen)) {
        studioRing.defaultSize = studioSizeNumber(query.size);
        handoff.set("size", String(studioRing.defaultSize));
      }
    } else if (chosen.inStock !== false && (pack || typeof query.stones === "string")) {
      const asset = pack !== "NONE" || typeof query.stones === "string" ? await loadPublishedRingAsset(ring) : undefined;
      if (pack && studioRing.packages.includes(pack) && (pack === "NONE" || asset?.engravingAnchor)) studioRing.defaultPackage = pack;
      const anchors = asset?.gemstoneAnchorMetadata;
      const seats = new Set(anchors?.state === "invalid" ? [] : anchors?.anchors.map(({ slotNumber }) => slotNumber));
      studioRing.defaultStones = atelierStones(query.stones, studioRing, chosen.id, seats);
    }
  }
  const fromHandoff = fromPreset || query.package !== undefined || query.stones !== undefined;
  const unavailable = fromHandoff && (!chosen || chosen.inStock === false ||
    (query.package !== undefined && !studioRing.defaultPackage) || (query.stones !== undefined && (!studioRing.defaultStones ||
      (fromPreset && studioRing.defaultStones.length !== presetStones?.length))) ||
    (fromPreset && query.size !== undefined && studioRing.defaultSize === undefined));
  const designKey = JSON.stringify([ring.id, material, chapter, variant, studioRing.defaultPackage, studioRing.defaultStones, studioRing.defaultSize, studioRing.defaultMemory, unavailable]);
  const studio = <PublishedRingDesigner key={designKey}
    collectionHref={chapter ? `/collection/${chapter}#pieces` : "/collection"}
    initialRing={studioRing}
    handoffNotice={unavailable ? "Some selections are no longer available. Review the options before continuing." : undefined}
  />;
  if (!fromPreset) return studio;
  const destination = `/design/${ring.id}?${handoff}`;
  return <CustomDesignAccess key={destination} destination={destination}>{studio}</CustomDesignAccess>;
}
