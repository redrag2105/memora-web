import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GeometryFixtureWorkspace } from "@/components/shop/designer/geometry-fixture-workspace";

export const metadata: Metadata = { title: "Geometry fixture | MEMORA", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function GeometryQaPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <GeometryFixtureWorkspace />;
}
