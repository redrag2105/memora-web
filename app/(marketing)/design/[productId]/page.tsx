import { myDesignsPath } from "@/lib/my-designs-location";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createHash } from "node:crypto";
import { PublishedRingDesigner } from "@/components/shop/designer/published-ring-designer";
import { CustomDesignAccess, PresetStudioResume } from "@/components/collection/product/custom-design-access";
import { publicRingGallery, publicRingTemplateIdSchema } from "@/lib/catalog/public-catalog";
import { studioChapterSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { loadPublishedCollectionPieceMaterial, loadPublishedRing, loadStudioRing } from "@/server/catalog/published-ring";
import { presetProductHref, presetStudioHref, presetStudioReference, readPresetStudioHandoff, requestedPresetSelection, savedPresetDesignId } from "@/lib/catalog/preset-studio-handoff";
import { resolvePresetStudio } from "@/server/catalog/preset-studio";
import { signatureDemoEnabled, signatureDemoHref, signatureDemoParam } from "@/lib/catalog/signature-demo-route";

export const metadata: Metadata = { title: "Ring Studio | Memora", robots: { index: false, follow: false } };

type DesignProductPageProps = {
  params: Promise<{
    productId: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function DesignProductPage({
  params,
  searchParams,
}: DesignProductPageProps) {
  const { productId } = await params;
  if (!publicRingTemplateIdSchema.safeParse(productId).success) notFound();
  const query = await searchParams;
  if (Array.isArray(query.preset) || (query.handoff !== undefined && !presetStudioReference(query))) notFound();
  const savedDesign = savedPresetDesignId(query.design);
  const startFresh = query.fresh === "1" && Boolean(savedDesign?.includes("-"));
  if (query.design !== undefined && !savedDesign || query.fresh !== undefined && !startFresh) notFound();
  const reference = presetStudioReference(query);
  if (reference && savedDesign) notFound();
  if (reference) return <CustomDesignAccess destination={`/design/${productId}?preset=1&handoff=${reference}`}>
    <PresetStudioResume templateId={productId} reference={reference} />
  </CustomDesignAccess>;
  const handoff = readPresetStudioHandoff(productId, query);
  if (!handoff || handoff.invalid.includes("collection")) notFound();
  const chapter = studioChapterSchema.safeParse(query.collection).data;
  const ring = await loadPublishedRing(productId);
  if (!ring) notFound();
  const collection = chapter ? await loadPublishedCollectionPieceMaterial(chapter, ring) : null;
  if (collection?.state === "unavailable") throw new Error("Published collection unavailable");
  if (collection && collection.state !== "ready") notFound();
  const studioRing = await loadStudioRing(ring, chapter, collection?.material.materialCode, { skipModel: true });
  const photos = publicRingGallery(ring);
  const requested = requestedPresetSelection(handoff);
  const { validated, issues, size, certificateReviews } = await resolvePresetStudio({ source: requested, invalid: handoff.invalid }, studioRing);
  const intent = requested.intent;
  const initialChapter = intent === "stone-placement" ? "gemstone" : intent === "text-engraving" ? "package"
    : intent === "custom-size" ? "size"
      : intent === "material" || intent === "gemstone" || intent === "size" || intent === "package" ? intent : "shape";
  const scope = createHash("sha256").update(presetStudioHref({ ...requested, intent: undefined })).digest("hex");
  const destination = presetStudioHref(requested);
  const back = presetProductHref(requested);
  const requestedSize = Number(requested.size);
  const initialRing: StudioRing = { ...studioRing, defaultVariantId: validated.variant ?? null,
    defaultPackage: requested.review?.package ? null : requested.package ?? studioRing.defaultPackage,
    defaultSize: !requested.review?.size && Number.isFinite(requestedSize) && requestedSize > 0 ? requestedSize : null,
    defaultStones: requested.stones, defaultMemory: requested.memory,
    initialReview: certificateReviews.length || requested.review?.stones || requested.review?.size ? { version: 1, certificates: certificateReviews,
      stonesUnverified: requested.review?.stones ? true : undefined, sizeUnverified: requested.review?.size ? true : undefined } : undefined };
  if (query.preset === "1" && chapter && query[signatureDemoParam] === "1" && signatureDemoEnabled(query[signatureDemoParam])) {
    return <PublishedRingDesigner initialRing={initialRing} collectionHref={signatureDemoHref(back)} backLabel="Back to product"
      photos={photos} signatureDemo demoExitHref={back}
      presetHandoff={{ scope, initialChapter, issues, carried: !issues.length &&
        (size !== undefined || Boolean(validated.stones.length) || Boolean(validated.package && validated.package !== "NONE")) }} />;
  }
  const studio = <PublishedRingDesigner key={savedDesign ? `${destination}:${savedDesign}` : destination} initialRing={initialRing} originalPreset={studioRing}
    collectionHref={savedDesign && !startFresh ? myDesignsPath : chapter ? back : "/design"}
    backLabel={savedDesign && !startFresh ? "My Designs" : chapter ? "Back to product" : "Studio entry"}
    savedDesign={savedDesign} startFresh={startFresh} photos={photos}
    presetHandoff={{ scope, initialChapter, openShapeDialogue: intent === "customize", issues, carried: !issues.length &&
      (size !== undefined || Boolean(validated.stones.length) || Boolean(validated.package && validated.package !== "NONE")) }} />;
  const studioDestination = savedDesign ? `${destination}&design=${savedDesign}${startFresh ? "&fresh=1" : ""}` : destination;
  return <CustomDesignAccess key={studioDestination} destination={studioDestination}
    returnHref={savedDesign && !startFresh ? myDesignsPath : chapter ? back : undefined}>{studio}</CustomDesignAccess>;
}
