import { notFound } from "next/navigation";
import { z } from "zod";
import { EditCartDesign } from "@/components/shop/designer/edit-cart-design";

export default async function EditCartRing({ params, searchParams }: {
  params: Promise<{ draftId: string }>; searchParams: Promise<{ scope?: string }>;
}) {
  const [{ draftId }, { scope }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(draftId).success || (scope !== "account" && scope !== "guest")) notFound();
  return <EditCartDesign key={`${scope}:${draftId}`} draftId={draftId} scope={scope} />;
}
