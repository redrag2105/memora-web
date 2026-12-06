import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { FingerprintPlacementCheck } from "@/components/orders/fingerprint-placement-check";
import { OrderPersonalizationStudio } from "@/components/orders/order-personalization-studio";
import { isProductionDeployment } from "@/lib/deployment-config";
import { getAccountConfig, isFingerprintPlacementCheckEnabled } from "@/server/account/config";

export const metadata: Metadata = { title: "Personalization Studio | Memora", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const placementSelection = z.object({ orderId: z.uuid(), ring: z.uuid(), version: z.uuid() });

type PersonalizationPageProps = {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ ring?: string | string[]; version?: string | string[] }>;
};

export default async function PersonalizationPage({
  params,
  searchParams,
}: PersonalizationPageProps) {
  const { orderId } = await params;
  const { ring, version } = await searchParams;
  if (ring !== undefined || version !== undefined) {
    const selection = placementSelection.safeParse({ orderId, ring, version });
    if (!selection.success || !isFingerprintPlacementCheckEnabled() || !getAccountConfig()) notFound();
    const { orderId: id, ring: ringId, version: versionId } = selection.data;
    return <FingerprintPlacementCheck key={`${id}/${ringId}/${versionId}`} orderId={id} ringId={ringId} versionId={versionId} />;
  }
  if (isProductionDeployment()) redirect("/account/orders");
  return <OrderPersonalizationStudio orderId={orderId} />;
}
