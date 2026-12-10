import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { FingerprintPlacementCheck } from "@/components/orders/fingerprint-placement-check";
import { getAccountConfig } from "@/server/account/config";
import { ringFolioReturn } from "@/lib/orders/order-return";

export const metadata: Metadata = { title: "Personalization Studio | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const placementSelection = z.object({ orderId: z.uuid(), ring: z.uuid(), version: z.uuid() });

type PersonalizationPageProps = {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ ring?: string | string[]; version?: string | string[]; return?: string | string[] }>;
};

export default async function PersonalizationPage({
  params,
  searchParams,
}: PersonalizationPageProps) {
  const { orderId } = await params;
  const { ring, version, return: returnTo } = await searchParams;
  if (ring !== undefined || version !== undefined) {
    const selection = placementSelection.safeParse({ orderId, ring, version });
    if (!selection.success || !getAccountConfig()) notFound();
    const { orderId: id, ring: ringId, version: versionId } = selection.data;
    const designHref = ringFolioReturn(typeof returnTo === "string" ? returnTo : undefined, id.toLowerCase(), ringId.toLowerCase());
    return <FingerprintPlacementCheck key={`${id}/${ringId}/${versionId}`} orderId={id} ringId={ringId} versionId={versionId} designHref={designHref} />;
  }
  const id = z.uuid().safeParse(orderId).data;
  redirect(id ? "/order-status?order=" + id.toLowerCase() : "/order-status");
}
