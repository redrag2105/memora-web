import { notFound } from "next/navigation";
import { CustomDesignAccess } from "@/components/collection/product/custom-design-access";
import { OriginalDesignWorkspace } from "@/components/shop/designer/original-design-workspace";
import { originalDesignId } from "@/lib/catalog/original-design-draft";
import { studioGenerationMode } from "@/server/studio-generation/config";

export default async function OriginalDesignPage({ params, searchParams }: {
  params: Promise<{ designId: string }>; searchParams: Promise<{ entry?: string | string[] }>;
}) {
  const id = originalDesignId.safeParse((await params).designId).data;
  if (!id) notFound();
  const canonical = id.toLowerCase();
  const fromDesigns = (await searchParams).entry === "designs";
  return <CustomDesignAccess destination={`/design/new/${canonical}${fromDesigns ? "?entry=designs" : ""}`} original>
    <OriginalDesignWorkspace key={canonical} id={canonical} generationMode={studioGenerationMode()} fromDesigns={fromDesigns} />
  </CustomDesignAccess>;
}
