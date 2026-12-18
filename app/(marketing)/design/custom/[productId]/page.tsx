import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import styles from "@/components/collection/product/preset-product.module.css";
import { CustomDesignAccess } from "@/components/collection/product/custom-design-access";
import { PresetConfiguredDetailImage } from "@/components/collection/product/preset-configured-image";
import { compatiblePresetStone } from "@/lib/catalog/preset-configuration";
import { presetProductHref, presetSelectionParams, readPresetStudioHandoff } from "@/lib/catalog/preset-studio-handoff";
import { publicRingGallery, publicRingPackageNames } from "@/lib/catalog/public-catalog";
import { studioGemstonePositions } from "@/lib/catalog/studio-gemstones";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { loadPublishedCollectionPieceMaterial, loadPublishedRing, loadPublishedRingAsset, loadStudioRing } from "@/server/catalog/published-ring";
import { resolvePresetStudio } from "@/server/catalog/preset-studio";

export const metadata: Metadata = { title: "Custom design reference | Memora", robots: { index: false } };

type Props = {
  params: Promise<{ productId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CustomDesignReference({ params, searchParams }: Props) {
  const [{ productId }, query] = await Promise.all([params, searchParams]);
  const handoff = readPresetStudioHandoff(productId, query);
  const chapter = handoff?.source.collection;
  if (!handoff || !chapter) notFound();
  const ring = await loadPublishedRing(productId);
  if (!ring) notFound();
  const collection = await loadPublishedCollectionPieceMaterial(chapter, ring);
  if (collection.state === "unavailable") throw new Error("Published collection unavailable");
  if (collection.state !== "ready") notFound();

  const catalog = await loadStudioRing(ring, chapter, undefined, { skipModel: true });
  const model = loadPublishedRingAsset(ring);
  const { validated, pack, size } = await resolvePresetStudio(handoff, catalog);
  const variant = catalog.variants.find(({ id }) => id === validated.variant);
  const positions = variant ? studioGemstonePositions(catalog, variant.id) : [];
  const stones = validated.stones.flatMap((selection) => {
    const option = compatiblePresetStone(positions, selection);
    return option ? [{ selection, preview: { ...option, name: option.name ?? "Certified gemstone" } }] : [];
  });
  const back = presetSelectionParams(validated);
  const memoryEnabled = validated.memory;
  const cover = publicRingGallery(ring)[0];
  const presetHref = presetProductHref(validated);
  const destination = `/design/custom/${ring.id}?${new URLSearchParams({ collection: chapter, ...Object.fromEntries(back) })}`;

  return <CustomDesignAccess key={destination} destination={destination} returnHref={presetHref}><main className={`${styles.boutique} ${styles.referencePage}`}>
    <div className={styles.referenceInner}>
      <Link href={presetHref} className={styles.customLink}><ArrowLeft size={16} aria-hidden /> Back to product</Link>
      <div className={styles.referenceGrid}>
        <PresetConfiguredDetailImage name={ring.name} model={model} catalogPhoto={cover}
          color={metalPreviewColor(variant?.materialName ?? collection.material.name)} gemstones={stones.map(({ preview }) => preview)} />
        <div>
          <h1>Custom design <em>reference.</em></h1>
          <p className={styles.lead}>Use this preset as a reference for a different shape or stone placement. Custom design requests and quotes are currently unavailable.</p>
          <dl className={styles.specifications}>
            <div><dt>Starting piece</dt><dd>{ring.name}</dd></div>
            {variant && <div><dt>Material</dt><dd>{variant.materialName}</dd></div>}
            {size !== undefined && <div><dt>Ring size</dt><dd>{size}</dd></div>}
            {stones.map(({ selection, preview }) => <div key={selection.slotNumber}><dt>Gemstone · Setting {selection.slotNumber}</dt><dd>{preview.name}</dd></div>)}
            {pack && <div><dt>Personalization</dt><dd>{pack === "NONE" ? "No engraving" : publicRingPackageNames[pack]}</dd></div>}
            {memoryEnabled && <div><dt>Digital Memory</dt><dd>Selected for the preset</dd></div>}
          </dl>
        </div>
      </div>
    </div>
  </main></CustomDesignAccess>;
}
