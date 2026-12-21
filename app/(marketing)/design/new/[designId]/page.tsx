import { notFound } from "next/navigation";
import { CustomDesignAccess } from "@/components/collection/product/custom-design-access";
import { OriginalDesignWorkspace } from "@/components/shop/designer/original-design-workspace";
import { originalDesignId } from "@/lib/catalog/original-design-draft";
import { studioGenerationMode } from "@/server/studio-generation/config";

export default async function OriginalDesignPage({ params }: { params: Promise<{ designId: string }> }) {
  const id = originalDesignId.safeParse((await params).designId).data;
  if (!id) notFound();
  const canonical = id.toLowerCase();
  return <CustomDesignAccess destination={`/design/new/${canonical}`} original>
    <OriginalDesignWorkspace key={canonical} id={canonical} generationMode={studioGenerationMode()} />
  </CustomDesignAccess>;
}
