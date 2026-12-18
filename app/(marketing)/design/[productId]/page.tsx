import { notFound } from "next/navigation";
import { createHash } from "node:crypto";
import { PublishedRingDesigner } from "@/components/shop/designer/published-ring-designer";
import { CustomDesignAccess, PresetStudioResume } from "@/components/collection/product/custom-design-access";
import { gemstoneLimit } from "@/lib/catalog/gemstone-selection";
import {
  publicCatalogMaterialCodeSchema, publicRingGallery, publicRingPackageSchema, publicRingTemplateIdSchema,
} from "@/lib/catalog/public-catalog";
import { studioChapterSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { loadPublishedCollectionPieceMaterial, loadPublishedRing, loadPublishedRingAsset, loadStudioRing } from "@/server/catalog/published-ring";
import { presetProductHref, presetStudioHref, presetStudioReference, readPresetStudioHandoff } from "@/lib/catalog/preset-studio-handoff";
import { resolvePresetStudio } from "@/server/catalog/preset-studio";

type DesignProductPageProps = {
  params: Promise<{
    productId: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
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
  const fromPreset = query.preset === "1";
  if (Array.isArray(query.preset) || (query.handoff !== undefined && !presetStudioReference(query))) notFound();
  const reference = presetStudioReference(query);
  if (reference) return <CustomDesignAccess destination={`/design/${productId}?preset=1&handoff=${reference}`}>
    <PresetStudioResume templateId={productId} reference={reference} />
  </CustomDesignAccess>;
  const handoff = fromPreset ? readPresetStudioHandoff(productId, query) : undefined;
  if (handoff?.invalid.includes("collection")) notFound();
  const material = publicCatalogMaterialCodeSchema.safeParse(query.material).data;
  const variant = publicRingTemplateIdSchema.safeParse(query.variant).data?.toLowerCase();
  const chapter = studioChapterSchema.safeParse(query.collection).data;
  const ring = await loadPublishedRing(productId);
  if (!ring) notFound();
  const collection = chapter ? await loadPublishedCollectionPieceMaterial(chapter, ring) : null;
  if (collection?.state === "unavailable") throw new Error("Published collection unavailable");
  if (collection && collection.state !== "ready") notFound();
  const selectedMaterial = fromPreset ? collection?.material.materialCode : material ?? collection?.material.materialCode;
  const studioRing = await loadStudioRing(ring, chapter, selectedMaterial, { skipModel: true });
  const photos = publicRingGallery(ring);
  if (handoff) {
    const { validated, issues, initialTool, size, pack } = await resolvePresetStudio(handoff, studioRing);
    const { intent, ...original } = handoff.source;
    void intent;
    const scope = createHash("sha256").update(presetStudioHref(original)).digest("hex");
    const destination = presetStudioHref(handoff.source);
    const back = presetProductHref(validated);
    const initialRing: StudioRing = { ...studioRing, defaultVariantId: validated.variant ?? null,
      defaultPackage: pack ?? (handoff.source.package || handoff.invalid.includes("package") ? null : undefined),
      defaultSize: size ?? null, defaultStones: validated.stones, defaultMemory: validated.memory };
    return <CustomDesignAccess key={destination} destination={destination} returnHref={back}>
      <PublishedRingDesigner initialRing={initialRing} collectionHref={back} backLabel={chapter ? "Back to product" : "Collection"} photos={photos}
        presetHandoff={{ scope, initialTool, intent: handoff.source.intent, issues, carried: !issues.length &&
          (size !== undefined || Boolean(validated.stones.length) || Boolean(pack && pack !== "NONE")) }} />
    </CustomDesignAccess>;
  }
  const chosen = !selectedMaterial && studioRing.variants.find(({ id }) => id === variant);
  if (chosen) {
    studioRing.defaultVariantId = chosen.id;
    const pack = publicRingPackageSchema.safeParse(query.package).data;
    if (chosen.inStock !== false && (pack || typeof query.stones === "string")) {
      const asset = pack !== "NONE" || typeof query.stones === "string" ? await loadPublishedRingAsset(ring) : undefined;
      if (pack && studioRing.packages.includes(pack) && (pack === "NONE" || asset?.engravingAnchor)) studioRing.defaultPackage = pack;
      const anchors = asset?.gemstoneAnchorMetadata;
      const seats = new Set(anchors?.state === "invalid" ? [] : anchors?.anchors.map(({ slotNumber }) => slotNumber));
      studioRing.defaultStones = atelierStones(query.stones, studioRing, chosen.id, seats);
    }
  }
  const fromHandoff = query.package !== undefined || query.stones !== undefined;
  const unavailable = fromHandoff && (!chosen || chosen.inStock === false ||
    (query.package !== undefined && !studioRing.defaultPackage) || (query.stones !== undefined && !studioRing.defaultStones));
  const designKey = JSON.stringify([ring.id, material, chapter, variant, studioRing.defaultPackage, studioRing.defaultStones, studioRing.defaultSize, studioRing.defaultMemory, unavailable]);
  return <PublishedRingDesigner key={designKey} photos={photos}
    collectionHref={chapter ? `/collection/${chapter}#pieces` : "/collection"}
    initialRing={studioRing}
    handoffNotice={unavailable ? "Some selections are no longer available. Review the options before continuing." : undefined}
  />;
}
