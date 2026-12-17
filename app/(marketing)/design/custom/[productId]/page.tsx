import type { Metadata } from "next";
import Image from "next/image";
import { ArrowLeft, Gem } from "lucide-react";
import { notFound } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import styles from "@/components/collection/product/preset-product.module.css";
import { compatiblePresetStone, decodePresetStones, encodePresetStones } from "@/lib/catalog/preset-configuration";
import { publicRingGallery, publicRingPackageNames, publicRingPackageSchema, publicRingTemplateIdSchema } from "@/lib/catalog/public-catalog";
import { studioGemstonePositions } from "@/lib/catalog/studio-gemstones";
import { studioChapterSchema } from "@/lib/catalog/studio-retail";
import { isStudioSize, studioSizeNumber } from "@/lib/catalog/studio-size";
import { loadPublishedCollectionPieceMaterial, loadPublishedRing, loadStudioRing } from "@/server/catalog/published-ring";

export const metadata: Metadata = { title: "Custom design reference | Memora", robots: { index: false } };

type Props = {
  params: Promise<{ productId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CustomDesignReference({ params, searchParams }: Props) {
  const [{ productId }, query] = await Promise.all([params, searchParams]);
  const chapter = studioChapterSchema.safeParse(query.collection).data;
  if (!chapter || !publicRingTemplateIdSchema.safeParse(productId).success) notFound();
  const ring = await loadPublishedRing(productId);
  if (!ring) notFound();
  const collection = await loadPublishedCollectionPieceMaterial(chapter, ring);
  if (collection.state === "unavailable") throw new Error("Published collection unavailable");
  if (collection.state !== "ready") notFound();

  const catalog = await loadStudioRing(ring, chapter, undefined, { skipModel: true });
  const variant = catalog.variants.find(({ id, inStock }) => id === query.variant && inStock !== false);
  const packageChoice = publicRingPackageSchema.safeParse(query.package).data;
  const pack = packageChoice && catalog.packages.includes(packageChoice) ? packageChoice : undefined;
  const size = typeof query.size === "string" && query.size.length <= 12 && isStudioSize(query.size, variant)
    ? studioSizeNumber(query.size) : undefined;
  const positions = variant ? studioGemstonePositions(catalog, variant.id) : [];
  const stones = (decodePresetStones(query.stones) ?? []).flatMap((selection) => {
    const option = compatiblePresetStone(positions, selection);
    return option ? [{ selection, name: option.name ?? "Certified gemstone" }] : [];
  });
  const back = new URLSearchParams();
  if (variant) back.set("variant", variant.id);
  if (size !== undefined) back.set("size", String(size));
  if (pack) back.set("package", pack);
  if (pack && pack !== "NONE" && query.memory === "1") back.set("memory", "1");
  if (stones.length) back.set("stones", encodePresetStones(stones.map(({ selection }) => selection)));
  const cover = publicRingGallery(ring)[0];
  const presetHref = `/collection/${chapter}/${ring.id}${back.size ? `?${back}` : ""}`;

  return <main className={`${styles.boutique} ${styles.referencePage}`}>
    <div className={styles.referenceInner}>
      <Link href={presetHref} className={styles.customLink}><ArrowLeft size={16} aria-hidden /> Back to the preset</Link>
      <div className={styles.referenceGrid}>
        <div className={styles.referenceImage}>
          {cover ? <Image src={cover} alt={`${ring.name} catalog photograph`} fill sizes="(min-width: 960px) 46vw, 92vw" />
            : <Gem size={44} strokeWidth={1.2} aria-hidden />}
        </div>
        <div>
          <h1>Custom design <em>reference.</em></h1>
          <p className={styles.lead}>Custom requests are currently unavailable. A custom ring will require a Memora account, a feasibility review and a separate quote.</p>
          <dl className={styles.specifications}>
            <div><dt>Starting piece</dt><dd>{ring.name}</dd></div>
            {variant && <div><dt>Material</dt><dd>{variant.materialName}</dd></div>}
            {size !== undefined && <div><dt>Ring size</dt><dd>{size}</dd></div>}
            {stones.map(({ selection, name }) => <div key={selection.slotNumber}><dt>Gemstone · Setting {selection.slotNumber}</dt><dd>{name}</dd></div>)}
            {pack && <div><dt>Personalization</dt><dd>{pack === "NONE" ? "No engraving" : publicRingPackageNames[pack]}</dd></div>}
          </dl>
        </div>
      </div>
    </div>
  </main>;
}
