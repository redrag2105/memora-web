import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicRingPreview } from "@/components/collection/public-ring-preview";
import { MemoraPublicApiError, readMemoraPublicApi } from "@/lib/memora-public-api";
import { loadSharedRingPreview, resolveSharedRingModel } from "@/lib/shared-ring-preview";

export const metadata: Metadata = {
  title: "Shared ring preview | Memora",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

type SharedRing = NonNullable<Awaited<ReturnType<typeof loadSharedRingPreview>>>;

async function Model({ preview }: { preview: SharedRing }) {
  const model = await resolveSharedRingModel(preview, readMemoraPublicApi).catch(() => undefined);
  return model ? <PublicRingPreview modelUrl={model} ringName={`${preview.templateName} base model`} />
    : <p role="status" className="mt-5 text-sm text-ring-primary/75">The base 3D model is unavailable for this preview.</p>;
}

export default async function SharedDesignPage({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  let preview: SharedRing | null = null;
  let unavailable = false;
  try {
    preview = await loadSharedRingPreview(code, readMemoraPublicApi);
  } catch (cause) {
    unavailable = !(cause instanceof MemoraPublicApiError && cause.status === 404);
  }
  return (
    <main className="min-w-0 bg-ring-background px-4 pb-20 pt-28 text-ring-primary sm:px-6">
      <div className="mx-auto max-w-3xl rounded-3xl border border-ring-primary/15 bg-white/60 p-5 sm:p-8">
        <h1 className="wrap-anywhere font-serif text-4xl sm:text-5xl">{preview?.templateName ?? "Shared ring preview"}</h1>
        {preview ? (
          <>
            <p className="mt-3 text-sm">Shared design preview</p>
            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt>Material</dt><dd className="min-w-0 wrap-anywhere font-medium">{preview.materialName}</dd>
              <dt>Ring size</dt><dd className="font-medium">{preview.ringSize}</dd>
              <dt>Gemstones</dt><dd className="font-medium">{preview.gemstoneCount || "None"}</dd>
            </dl>
            <section className="mt-7 border-t border-ring-primary/15 pt-5" aria-labelledby="shared-ring-model">
              <h2 id="shared-ring-model" className="font-serif text-2xl">Base 3D model</h2>
              <Suspense fallback={<p className="mt-5 text-sm" role="status">Checking model availability…</p>}>
                <Model preview={preview} />
              </Suspense>
            </section>
          </>
        ) : <p className="mt-4 text-sm" role="status">{unavailable ? "The preview is temporarily unavailable. Try opening the link again."
          : "This preview link is invalid, has expired, or was revoked."}</p>}
        <Link href="/collection/catalog" className="mt-6 inline-block text-sm font-semibold underline underline-offset-4">Browse the collection</Link>
      </div>
    </main>
  );
}
