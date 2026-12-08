import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PublicRingEstimate } from "@/components/collection/public-ring-estimate";
import { PublicRingPreview } from "@/components/collection/public-ring-preview";
import { PublicRingTemplateList } from "@/components/collection/public-ring-template-list";
import { EngravingExamples } from "@/components/shop/designer/engraving-examples";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { guestCartTemplateCode } from "@/lib/catalog/guest-cart";
import {
  filterPublicRingTemplatesByMaterial,
  listPublicCatalogMaterials,
  listPublicRingTemplates,
  publicCatalogMaterialCodeSchema,
  publicRingTemplateIdSchema,
  readPublicRingModelUrl,
  readPublicRingSpecificationView,
  readPublicRingTemplate,
  type PublicCatalogMaterial,
  type PublicRingPackage,
  type PublicRingTemplate,
} from "@/lib/catalog/public-catalog";
import { readPublicStandardStone } from "@/lib/catalog/public-ring-estimate";
import { optionalCertifiedSlots } from "@/lib/catalog/public-certified-stones";
import {
  isMemoraPublicPriceEstimatesEnabled, isMemoraPublicStandardStoneEstimatesEnabled, MemoraPublicApiError, readMemoraPublicApi,
} from "@/lib/memora-public-api";
import { isGuestCartEnabled, isGuestConsultationEnabled } from "@/server/guest/config";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";

export const metadata: Metadata = { title: "Ring catalog | Memora" };
export const dynamic = "force-dynamic";

const packageNames: Record<PublicRingPackage, string> = {
  NONE: "No personalization",
  FINGERPRINT: "Fingerprint",
  SOUNDWAVE: "SoundWave",
};

function MaterialFilter({ materials, selection }: { materials: PublicCatalogMaterial[]; selection?: string }) {
  if (!materials.length) return null;
  return (
    <form action="/collection/catalog" method="get" aria-label="Filter rings" className="mt-7 flex flex-wrap items-end gap-3">
      <label className="grid max-w-full gap-2 text-sm font-semibold">
        Material
        <select name="material" defaultValue={selection ?? ""}
          className="max-w-full rounded-lg border border-ring-primary/25 bg-white px-3 py-2 text-base text-ring-primary focus-visible:outline-2 focus-visible:outline-ring-primary">
          <option value="">All materials</option>
          {materials.map(({ materialCode, name }) => <option key={materialCode} value={materialCode}>{name}</option>)}
        </select>
      </label>
      <button type="submit"
        className="rounded-lg border border-ring-primary/25 px-4 py-2 text-sm font-semibold hover:bg-white focus-visible:outline-2 focus-visible:outline-ring-primary">
        Apply filter
      </button>
      {selection && (
        <Link href="/collection/catalog" prefetch={false}
          className="inline-flex min-h-9 items-center text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring-primary">
          Clear filter
        </Link>
      )}
    </form>
  );
}

function GemstoneSlots({ slots }: {
  slots: ReadonlyArray<{ slotNumber: number; isRequired: boolean; slotType?: string }>;
}) {
  return (
    <div>
      <dt className="font-semibold">Gemstone slots</dt>
      <dd className="mt-2">
        {slots.length ? (
          <ul className="space-y-1">
            {slots.map(({ slotNumber, slotType, isRequired }) => (
              <li key={slotNumber} className="wrap-anywhere">
                Slot {slotNumber}{slotType ? ` · ${slotType.replaceAll("_", " ").toLowerCase()}` : ""} · {isRequired ? "required" : "optional"}
              </li>
            ))}
          </ul>
        ) : "This design has no gemstone slots."}
      </dd>
    </div>
  );
}

async function RingModelPreview({ ring }: { ring: PublicRingTemplate }) {
  const modelUrl = await readPublicRingModelUrl(ring, readMemoraPublicApi).catch(() => undefined);
  return modelUrl
    ? <PublicRingPreview key={ring.id} modelUrl={modelUrl} ringName={ring.name} />
    : <p className="mt-5 text-sm text-ring-primary/80" role="status">The 3D preview is temporarily unavailable.</p>;
}

async function RingSpecifications({ ring, showDescription, requestedMaterial }: {
  ring: PublicRingTemplate;
  showDescription: boolean;
  requestedMaterial?: PublicCatalogMaterial["materialCode"] | null;
}) {
  const view = await readPublicRingSpecificationView(ring, readMemoraPublicApi, requestedMaterial ?? undefined);
  const specifications = view.state === "complete" ? view.specifications : null;
  const hasFingerprint = specifications?.packages.includes("FINGERPRINT");
  const hasSoundwave = specifications?.packages.includes("SOUNDWAVE");
  const publicEstimates = isMemoraPublicPriceEstimatesEnabled();
  const guestCartEnabled = isGuestCartEnabled() && ring.templateCode === guestCartTemplateCode;
  const standardStone = specifications && isMemoraPublicStandardStoneEstimatesEnabled()
    ? await readPublicStandardStone(ring, specifications, readMemoraPublicApi).catch(() => undefined)
    : undefined;
  const defaultVariantId = requestedMaterial === undefined ? undefined : specifications?.preferredEstimateVariantId ?? null;

  return (
    <section id="specifications" aria-labelledby="specifications-title" className="mt-8 rounded-2xl border border-ring-primary/15 bg-white/50 p-5 sm:p-7">
      <h2 id="specifications-title" className="wrap-anywhere font-serif text-3xl leading-tight">{ring.name}</h2>
      {showDescription && ring.description.trim() && (
        <p lang="vi" className="mt-2 max-w-2xl wrap-anywhere text-sm leading-relaxed text-ring-primary/80">
          {ring.description}
        </p>
      )}
      <Suspense fallback={<div aria-hidden className="mt-5 h-11" />}>
        <RingModelPreview ring={ring} />
      </Suspense>
      {specifications ? (
        <dl className="mt-6 grid gap-6 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="font-semibold">Material and size</dt>
            <dd className="mt-2">
              {specifications.materials.length ? (
                <ul className="space-y-1">
                  {specifications.materials.map(({ id, name, standardSizes, resizeRanges }) => (
                    <li key={id}>
                      <p>{name} · Standard {standardSizes.join(", ")}</p>
                      {resizeRanges.map(({ standardSize, minSize, maxSize }) => (
                        <p key={`${standardSize}-${minSize}-${maxSize}`} className="text-ring-primary/70">
                          Resize range for {standardSize} · {minSize}–{maxSize}
                        </p>
                      ))}
                    </li>
                  ))}
                </ul>
              ) : "No material variants listed."}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Personalization packages</dt>
            <dd className="mt-2">
              {specifications.packages.map((ringPackage) => packageNames[ringPackage]).join(", ") || "No packages listed."}
              {(hasFingerprint || hasSoundwave) && <div className="mt-3 space-y-2">
                {hasFingerprint && <EngravingExamples key={`${ring.id}:fingerprint`} kind="fingerprint" />}
                {hasSoundwave && <EngravingExamples key={`${ring.id}:soundwave`} kind="soundwave" />}
              </div>}
            </dd>
          </div>
          <GemstoneSlots slots={specifications.slots} />
        </dl>
      ) : view.state === "slots-only" ? (
        <div className="mt-6 space-y-3 text-sm">
          <p role="status">Material, size and personalization options are temporarily unavailable.</p>
          <dl><GemstoneSlots slots={view.slots} /></dl>
        </div>
      ) : <p className="mt-3 text-sm" role="status">Specifications are temporarily unavailable.</p>}
      {specifications && (publicEstimates || guestCartEnabled) && (
        <PublicRingEstimate
          key={`${ring.id}:${defaultVariantId ?? (defaultVariantId === null ? "choose" : "default")}`}
          templateCode={ring.templateCode}
          templateId={ring.id}
          variants={specifications.estimateVariants}
          defaultVariantId={defaultVariantId}
          packages={specifications.packages.filter((value) => publicEstimates || value === "NONE")
            .map((value) => ({ value, label: packageNames[value] }))}
          standardStone={standardStone}
          certifiedSlots={publicEstimates ? optionalCertifiedSlots(specifications.slots) : undefined}
        />
      )}
    </section>
  );
}

export default async function PublicRingCatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ ring?: string | string[]; material?: string | string[] }>;
}) {
  const { ring, material } = await searchParams;
  const exactId = publicRingTemplateIdSchema.safeParse(ring).data;
  const [templates, materials] = await Promise.all([
    exactId ? undefined : listPublicRingTemplates(readMemoraPublicApi).catch(() => null),
    exactId ? undefined : listPublicCatalogMaterials(readMemoraPublicApi).catch(() => null),
  ]);
  const materialCode = publicCatalogMaterialCodeSchema.safeParse(material).data;
  const selectedMaterial = materials?.find((item) => item.materialCode === materialCode);
  const filter = selectedMaterial && templates && await filterPublicRingTemplatesByMaterial(templates, selectedMaterial.id, readMemoraPublicApi);
  const browseHref = materialCode ? `/collection/catalog?material=${materialCode}` : "/collection/catalog";
  const backPath = exactId ? browseHref : "/collection";
  const backLabel = !exactId ? "Back to collections" : materialCode ? "Back to filtered rings" : "Browse all rings";
  const visibleTemplates = filter ? filter.matches : templates;
  const unavailableFilter = !exactId && !materials?.length;
  const invalidFilter = !exactId && Boolean(material) && !selectedMaterial && !unavailableFilter;
  const selected = exactId
    ? await readPublicRingTemplate(exactId, readMemoraPublicApi).catch((error: unknown) =>
      error instanceof MemoraPublicApiError && error.status === 404 ? undefined : null)
    : templates?.find(({ templateCode }) => ring === templateCode);

  return (
    <main className="min-h-svh bg-ring-background px-5 pb-16 text-ring-primary sm:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4 py-6">
          <Link href="/" aria-label="Memora home"><MemoraLogo size="md" /></Link>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {isGuestCartEnabled() && (
              <Link href="/cart" className="text-sm font-semibold underline decoration-ring-primary/35 underline-offset-4">
                Guest cart
              </Link>
            )}
            <Link href={backPath} className="text-sm underline decoration-ring-primary/35 underline-offset-4">
              {backLabel}
            </Link>
          </div>
        </header>

        <h1 className="mt-8 font-serif text-5xl leading-tight sm:mt-12 sm:text-6xl">Ring catalog</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ring-primary/80">
          Explore ring specifications and previews.
        </p>
        {(isGuestConsultationEnabled() || isAccountConsultationEnabled()) && (
          <Link href="/consultation" prefetch={false}
            className="mt-4 inline-flex text-sm font-semibold underline underline-offset-4">
            Get ring advice
          </Link>
        )}

        {selected && <RingSpecifications ring={selected} showDescription={Boolean(exactId)}
          requestedMaterial={material ? materialCode ?? null : undefined} />}
        {selected === null && <p className="mt-6 text-sm">The ring details are temporarily unavailable.</p>}
        {(templates || exactId) && ring && selected === undefined && (
          <p className="mt-6 text-sm">That ring is unavailable in this catalog.</p>
        )}

        {materials && <MaterialFilter key={selectedMaterial?.materialCode ?? "all"} materials={materials} selection={selectedMaterial?.materialCode} />}
        {unavailableFilter && templates && (
          <p className="mt-4 text-sm" role="status">Material filters are temporarily unavailable. Showing all rings.</p>
        )}
        {invalidFilter && (
          <p className="mt-4 text-sm" role="status">
            This material filter is unavailable. Showing all rings.{" "}
            <Link href="/collection/catalog" prefetch={false} className="underline underline-offset-4">Clear filter</Link>
          </p>
        )}
        {selectedMaterial && filter && filter.uncheckedCount > 0 && (
          <p className="mt-4 text-sm" role="status">
            Some rings could not be checked for this material. Only confirmed matches are shown.{" "}
            <a href={browseHref} className="underline underline-offset-4">Try again</a>
          </p>
        )}

        {exactId ? null : !visibleTemplates ? (
          <p className="mt-10 border-t border-ring-primary/15 pt-6">The ring catalog is temporarily unavailable.</p>
        ) : !visibleTemplates.length ? (
          <p className="mt-10 border-t border-ring-primary/15 pt-6">
            {filter && filter.uncheckedCount > 0 ? "No confirmed matches yet."
              : selectedMaterial ? "No rings are listed in this material." : "No ring templates are currently listed."}
          </p>
        ) : (
          <PublicRingTemplateList templates={visibleTemplates} materialCode={selectedMaterial?.materialCode} currentTemplateId={selected?.id} />
        )}
      </div>
    </main>
  );
}
