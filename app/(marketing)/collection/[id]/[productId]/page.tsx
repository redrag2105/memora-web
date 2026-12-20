import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getCollectionChapterById, type CollectionProduct } from "@/components/collection/collection-data";
import { ProductDetailPage } from "@/components/collection/product/product-detail-page";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isGuestConsultationEnabled } from "@/server/guest/config";
import type { PresetCatalog } from "@/lib/catalog/preset-configuration";
import {
  publicCatalogMaterialCodeSchema,
  publicRingGallery,
  publicRingTemplateIdSchema,
  readPublicRingCatalogDetails,
  storefrontTemplateCodeSchema,
  type PublicRingTemplate,
} from "@/lib/catalog/public-catalog";
import { readCachedMemoraCatalog } from "@/lib/memora-public-api";
import { loadPublishedCollection, loadPublishedRing, loadPublishedRingAsset } from "@/server/catalog/published-ring";
import { optionalCertifiedSlots } from "@/lib/catalog/public-certified-stones";
import { signatureDemoEnabled, signatureDemoParam } from "@/lib/catalog/signature-demo-route";

type PageProps = {
  params: Promise<{ id: string; productId: string }>;
  searchParams: Promise<{ material?: string | string[]; [signatureDemoParam]?: string | string[] }>;
};

export const dynamic = "force-dynamic";

const loadPiece = cache(async (id: string, productId: string) => {
  const chapter = getCollectionChapterById(id);
  if (!chapter) return undefined;
  const [collection, ring] = await Promise.all([loadPublishedCollection(id), loadPublishedRing(productId)]);
  if (collection.state === "unavailable") throw new Error("Published collection unavailable");
  if (!ring || collection.state !== "ready" || !collection.matches.some(({ id }) => id === ring.id)) return undefined;
  return { chapter, collection, ring };
});

function collectionProduct(ring: PublicRingTemplate, metal: string): CollectionProduct {
  const gallery = publicRingGallery(ring);
  return {
    id: ring.id, studioProductId: ring.id, name: ring.name, description: ring.description,
    metal, gallery, image: gallery[0] ?? "",
    subtitle: "", basePrice: 0, priceLabel: "", widthRange: "", finish: "",
    engraving: "", leadTime: "", story: ["", ""], craftBeats: [], memoryNote: "",
  };
}

export async function generateMetadata({
  params,
}: Pick<PageProps, "params">): Promise<Metadata> {
  const { id, productId } = await params;
  if (!publicRingTemplateIdSchema.safeParse(productId).success) return { title: "Product — Memora" };
  const published = await loadPiece(id, productId);
  return published
    ? { title: `${published.ring.name} — ${published.chapter.title} | Memora`, description: published.ring.description }
    : { title: "Product — Memora" };
}

export default async function CollectionProductDetailRoute({
  params,
  searchParams,
}: PageProps) {
  const { id, productId } = await params;
  if (!getCollectionChapterById(id) || !publicRingTemplateIdSchema.safeParse(productId).success) notFound();
  const query = await searchParams;
  const requested = publicCatalogMaterialCodeSchema.safeParse(query.material).data;
  const piece = loadPiece(id, productId);
  const ringRead = loadPublishedRing(productId);
  const model = ringRead.then((ring) => ring && loadPublishedRingAsset(ring));
  const specifications = ringRead.then((ring) => ring && readPublicRingCatalogDetails(ring.id, readCachedMemoraCatalog,
    undefined, { includeRequiredGemstones: true }).catch(() => undefined));
  const [ctx, detail] = await Promise.all([piece, specifications]);
  if (!ctx) notFound();
  const { collection, ring, chapter } = ctx;
  const catalog: PresetCatalog = {
    templateId: ring.id,
    templateCode: storefrontTemplateCodeSchema.parse(ring.templateCode),
    materials: detail?.materials.map(({ id, name, materialCode }) => ({ id, name, materialCode })) ?? [],
    variants: detail?.estimateConfigurations ?? [],
    packages: detail?.packages ?? [],
    standardStones: detail?.standardStones,
    requiredSlots: detail?.slots.filter(({ isRequired }) => isRequired).map(({ slotNumber }) => slotNumber),
    slotTypes: detail && Object.fromEntries(detail.slots.map(({ slotNumber, slotType }) => [slotNumber, slotType])),
    certifiedSlots: detail ? optionalCertifiedSlots(detail.slots, { includeRequired: true }) : [],
    certifiedOptions: detail?.gemstoneCompatibility.state === "complete"
      ? detail.gemstoneCompatibility.stones.filter(({ isCertified, inStock }) => isCertified && inStock !== false)
      : undefined,
  };
  const products = collection.matches.map((piece) => {
    const code = storefrontTemplateCodeSchema.safeParse(piece.templateCode).data;
    return { ...collectionProduct(piece, collection.material.name), catalogRender: code && `/image/order-rings/${code.toLowerCase()}.webp` };
  });
  const phone = process.env.MEMORA_STORE_PHONE?.trim();
  const email = process.env.MEMORA_STORE_EMAIL?.trim();
  const contact = {
    phone: phone && /^\+?\d{8,15}$/.test(phone.replace(/[ ().-]/g, "")) ? phone : undefined,
    email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined,
    onlineConsultation: isAccountConsultationEnabled() || isGuestConsultationEnabled(),
  };
  return <ProductDetailPage
    key={`${ring.id}:${requested ?? ""}`}
    slide={{ ...chapter, products }}
    product={collectionProduct(ring, collection.material.name)}
    model={model}
    siblings={products.filter(({ id }) => id !== ring.id)}
    catalog={catalog}
    signatureDemo={signatureDemoEnabled(query[signatureDemoParam])}
    offerSignatureDemo={process.env.NODE_ENV === "development"}
    contact={contact}
    lifetimeCarePublished={process.env.MEMORA_RING_CARE_POLICY_VERSION === "lifetime-care-six-months-v1"}
    preferredMaterial={requested ?? collection.material.materialCode}
  />;
}
