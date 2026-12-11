import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { FingerprintPlacementCheck } from "@/components/orders/fingerprint-placement-check";
import { SoundwaveUploadWorkspace } from "@/components/orders/soundwave-upload-workspace";
import { getAccountConfig } from "@/server/account/config";
import { personalizationReturn, ringFolioReturn } from "@/lib/orders/order-return";

export const metadata: Metadata = { title: "Personalization Studio | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const placementSelection = z.object({ orderId: z.uuid(), ring: z.uuid(), version: z.uuid() });

type PersonalizationPageProps = {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ ring?: string | string[]; version?: string | string[]; return?: string | string[]; upload?: string | string[]; editor?: string | string[]; step?: string | string[] }>;
};

export default async function PersonalizationPage({
  params,
  searchParams,
}: PersonalizationPageProps) {
  const { orderId } = await params;
  const { ring, version, return: returnTo, upload, editor, step } = await searchParams;
  if (step !== undefined && step !== "review") notFound();
  const initialReview = step === "review";
  const safeReturn = typeof returnTo === "string" ? returnTo : undefined;
  if (upload !== undefined) {
    const selection = z.object({ orderId: z.uuid(), upload: z.uuid() }).safeParse({ orderId, upload });
    if (!selection.success || ring !== undefined || version !== undefined || editor !== undefined || initialReview || !getAccountConfig()) notFound();
    const { orderId: id, upload: ringId } = selection.data;
    return <SoundwaveUploadWorkspace key={`${id}/${ringId}`} orderId={id} ringId={ringId} backHref={personalizationReturn(safeReturn, id, ringId)} />;
  }
  if (ring !== undefined || version !== undefined) {
    const selection = placementSelection.safeParse({ orderId, ring, version });
    if (!selection.success || !getAccountConfig()) notFound();
    const { orderId: id, ring: ringId, version: versionId } = selection.data;
    const designHref = ringFolioReturn(safeReturn, id.toLowerCase(), ringId.toLowerCase());
    if (editor === "soundwave") return <SoundwaveUploadWorkspace key={`${id}/${ringId}/${versionId}/${step}`} orderId={id} ringId={ringId} versionId={versionId} backHref={designHref} initialReview={initialReview} />;
    if (editor !== undefined) notFound();
    return <FingerprintPlacementCheck key={`${id}/${ringId}/${versionId}/${step}`} orderId={id} ringId={ringId} versionId={versionId} designHref={designHref} initialReview={initialReview} />;
  }
  if (editor !== undefined || initialReview) notFound();
  const id = z.uuid().safeParse(orderId).data;
  redirect(id ? "/order-status?order=" + id.toLowerCase() : "/order-status");
}
