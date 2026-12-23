import { notFound } from "next/navigation";
import { z } from "zod";
import { EditCartDesign } from "@/components/shop/designer/edit-cart-design";
import { studioReturnDestination } from "@/lib/catalog/studio-retail";
import { cartDraftReturnDestination } from "@/lib/catalog/order-selection";

export default async function EditCartRing({ params, searchParams }: {
  params: Promise<{ draftId: string }>; searchParams: Promise<{ scope?: string; from?: string }>;
}) {
  const [{ draftId }, { scope, from }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(draftId).success || (scope !== "account" && scope !== "guest")) notFound();
  const returnTo = typeof from === "string" ? from : undefined;
  const origin = cartDraftReturnDestination(returnTo) ?? studioReturnDestination(returnTo);
  return <EditCartDesign key={`${scope}:${draftId}`} draftId={draftId} scope={scope}
    from={origin && !origin.startsWith("/design/edit/") ? origin : undefined} />;
}
