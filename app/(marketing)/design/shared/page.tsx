import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { CustomerRecovery } from "@/components/ui/customer-page";
import { Button, buttonVariants } from "@/components/ui/button";
import { PublicRingPreview, PublicRingPreviewLoading } from "@/components/collection/public-ring-preview";
import { MemoraPublicApiError, readCachedMemoraCatalog, readMemoraPublicApi } from "@/lib/memora-public-api";
import { loadSharedRingPreview, resolveSharedRingModel } from "@/lib/shared-ring-preview";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Shared ring design | Memora",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

type SharedRing = NonNullable<Awaited<ReturnType<typeof loadSharedRingPreview>>>;
const stageHeight = "min-h-[23rem] sm:min-h-[28rem] lg:min-h-[34rem]";

function PreviewFallback({ message }: { message?: string }) {
  return <div className={cn(stageHeight, "relative flex items-end overflow-hidden bg-ring-secondary p-5 sm:p-8 lg:h-full")}>
    <Image src="/image/ring-gold-velvet.png" alt="" fill sizes="(min-width: 1024px) 56vw, 100vw"
      className="object-cover opacity-70" />
    {message && <p role="status" className="relative max-w-sm rounded-lg bg-ring-secondary px-4 py-3 text-sm leading-relaxed text-txt-inverse">{message}</p>}
  </div>;
}

async function DesignStage({ preview }: { preview: SharedRing }) {
  const model = await resolveSharedRingModel(preview, readCachedMemoraCatalog).catch(() => null);
  return model
    ? <PublicRingPreview modelUrl={model} ringName={preview.templateName}
      metalColor={metalPreviewColor(preview.materialName)} showGemstones={preview.gemstoneCount > 0} fallback={<PreviewFallback
      message="The 3D model is temporarily unavailable. You can still view the ring details." />} />
    : <PreviewFallback message={model === null ? "The 3D model is temporarily unavailable. You can still view the ring details."
      : "This shared design has no 3D model. Its saved details are shown here."} />;
}

export default async function SharedDesignPage({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  let preview: SharedRing | null = null;
  let unavailable = false;
  try {
    preview = await loadSharedRingPreview(code, readMemoraPublicApi);
  } catch (cause) {
    unavailable = !(cause instanceof MemoraPublicApiError && [404, 410].includes(cause.status));
  }
  if (!preview) return <CustomerRecovery title={unavailable ? "This design is temporarily unavailable" : "This shared link is unavailable"}
    description={unavailable ? "Reopen the shared link in a moment to try again." : "Ask the person who shared this design for a new link."}>
    <Button asChild variant="customer-primary" size="customer"><Link href="/collection">Browse the collection</Link></Button>
  </CustomerRecovery>;

  return <main className="bg-ring-background text-ring-primary">
    <div className={tw.silkShell}>
      <div className={cn(tw.silkContent, "mx-auto grid max-w-[100rem] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]")}>
        <section aria-label="Ring design preview" className="min-w-0 self-stretch">
          <Suspense fallback={<PublicRingPreviewLoading />}>
            <DesignStage preview={preview} />
          </Suspense>
        </section>
        <section aria-labelledby="shared-design-title" className="flex min-w-0 flex-col justify-center px-[clamp(1.25rem,5vw,5rem)] py-10 sm:py-14 lg:pt-28">
          <h1 id="shared-design-title" className="max-w-[16ch] font-serif text-[clamp(2.85rem,4.6vw,5.5rem)] leading-[0.98] font-medium tracking-[-0.026em] text-balance wrap-anywhere">
            {preview.templateName}
          </h1>
          <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-shop-body">
            A Memora ring shared with you as a view-only design.
          </p>
          <dl className="mt-8 grid max-w-lg grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-baseline gap-x-4 gap-y-4 border-y border-ring-primary/15 py-5 text-sm">
            <dt className="text-shop-muted">Material</dt><dd className="text-right font-semibold wrap-anywhere">{preview.materialName}</dd>
            <dt className="text-shop-muted">Ring size</dt><dd className="text-right font-semibold tabular-nums">{preview.ringSize}</dd>
            <dt className="text-shop-muted">Gemstones</dt><dd className="text-right font-semibold tabular-nums">{preview.gemstoneCount || "None"}</dd>
          </dl>
          <Link href="/collection" className={buttonVariants({ variant: "customer-primary", size: "customer", className: "mt-8 w-fit px-5" })}>
            Browse the collection
          </Link>
        </section>
      </div>
    </div>
  </main>;
}
