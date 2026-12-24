import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getCollectionChapterById, type CollectionProduct } from "@/components/collection/collection-data";
import { ProductDetailPage } from "@/components/collection/product/product-detail-page";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isGuestConsultationEnabled } from "@/server/guest/config";
import { readStoreContact } from "@/server/catalog/store-contact";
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
import { publishedRingRenderPath } from "@/lib/catalog/order-ring-thumbnail";

const storefront = new URL("https://memora.style");

type PageProps = {
  params: Promise<{ id: string; productId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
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

function collectionProduct(ring: PublicRingTemplate, metal: string, materialCode?: string) {
  const gallery = publicRingGallery(ring);
  const materialRender = publishedRingRenderPath(ring.templateCode, materialCode ?? metal);
  const catalogRender = materialRender ?? publishedRingRenderPath(ring.templateCode);
  return {
    id: ring.id, studioProductId: ring.id, name: ring.name, description: ring.description,
    metal, gallery, image: gallery[0] ?? catalogRender ?? "", catalogRender,
    subtitle: "", basePrice: 0, priceLabel: "", widthRange: "", finish: "",
    engraving: "", leadTime: "", story: ["", ""], craftBeats: [], memoryNote: "",
  } satisfies CollectionProduct & { catalogRender?: string };
}

const privateRobots = { index: false, follow: false };
const publicStorefrontRequest = cache(async () => {
  const host = (await headers()).get("host")?.toLowerCase();
  return process.env.NODE_ENV === "production" && (host === storefront.host || host === `${storefront.host}:443`);
});
const isCleanProduct = (query: Awaited<PageProps["searchParams"]>) => Object.keys(query).length === 0;
const publicUrl = (path: string) => new URL(path, storefront).href;
const productUrl = (chapter: string, id: string) => publicUrl(`/collection/${chapter}/${id}`);
const productDescription = (product: { name: string; description: string }, collection: string) =>
  product.description.trim() || `Explore ${product.name} in Memora’s ${collection} collection.`;

function publicProductImage(product: CollectionProduct & { catalogRender?: string }) {
  const source = product.gallery.find((url) => {
    const image = new URL(url);
    return !image.search && !image.hash;
  }) ?? product.catalogRender;
  return source ? publicUrl(source) : undefined;
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ id, productId }, query] = await Promise.all([params, searchParams]);
  const fallback: Metadata = { title: "Product — Memora", robots: privateRobots };
  if (!publicRingTemplateIdSchema.safeParse(productId).success) return fallback;
  const published = await loadPiece(id, productId);
  if (!published) return fallback;
  const { ring, chapter, collection } = published;
  const product = collectionProduct(ring, collection.material.name, collection.material.materialCode);
  const title = `${product.name} — ${chapter.title} | Memora`;
  const description = productDescription(product, chapter.title);
  const canonical = productUrl(chapter.id, ring.id);
  const imageUrl = publicProductImage(product);
  const image = imageUrl ? { url: imageUrl, alt: product.name } : undefined;
  return {
    title, description,
    alternates: { canonical },
    robots: isCleanProduct(query) && await publicStorefrontRequest() ? undefined : privateRobots,
    openGraph: { type: "website", siteName: "Memora", url: canonical, title, description, images: image ? [image] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : undefined },
  };
}

function ProductStructuredData({ product, chapter }: { product: ReturnType<typeof collectionProduct>; chapter: { id: string; title: string } }) {
  const canonical = productUrl(chapter.id, product.id);
  const image = publicProductImage(product);
  const items = [
    { name: "Collections", item: publicUrl("/collection") },
    { name: chapter.title, item: publicUrl(`/collection/${chapter.id}`) },
    { name: product.name, item: canonical },
  ];
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Product", "@id": `${canonical}#product`, url: canonical, name: product.name,
        mainEntityOfPage: canonical, description: productDescription(product, chapter.title), image: image ? [image] : undefined },
      { "@type": "BreadcrumbList", itemListElement: items.map((item, index) => ({
        "@type": "ListItem", position: index + 1, ...item,
      })) },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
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
  const model = ringRead.then((ring) => ring && loadPublishedRingAsset(ring), () => undefined);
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
  const products = collection.matches.map((piece) => collectionProduct(piece, collection.material.name, collection.material.materialCode));
  const product = collectionProduct(ring, collection.material.name, collection.material.materialCode);
  const indexable = isCleanProduct(query) && await publicStorefrontRequest();
  const contact = {
    ...readStoreContact(),
    accountConsultation: isAccountConsultationEnabled(),
    guestConsultation: isGuestConsultationEnabled(),
  };
  return <>
    {indexable && <ProductStructuredData product={product} chapter={chapter} />}
    <ProductDetailPage
      key={ring.id}
      slide={{ ...chapter, products }}
      product={product}
      model={model}
      siblings={products.filter(({ id }) => id !== ring.id)}
      catalog={catalog}
      signatureDemo={query[signatureDemoParam] === "1" && signatureDemoEnabled(query[signatureDemoParam])}
      offerSignatureDemo={process.env.NODE_ENV === "development"}
      contact={contact}
      lifetimeCarePublished={process.env.MEMORA_RING_CARE_POLICY_VERSION === "lifetime-care-six-months-v1"}
      preferredMaterial={requested ?? collection.material.materialCode}
    />
  </>;
}
