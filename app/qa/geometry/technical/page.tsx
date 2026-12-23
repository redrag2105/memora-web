import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TechnicalGeometryFixture } from "@/components/shop/designer/technical-geometry-fixture";
import { studioTechnicalWorkbench } from "@/server/studio-technical-workbench";

export const metadata: Metadata = { title: "Technical geometry fixture | MEMORA", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function TechnicalGeometryFixturePage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const capability = await studioTechnicalWorkbench.submit(undefined, undefined);
  return <TechnicalGeometryFixture operationsAvailable={capability.status === "available"} />;
}
