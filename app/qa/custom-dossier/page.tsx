import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CustomDossierFixture } from "@/components/shop/designer/custom-dossier-fixture";

export const metadata: Metadata = { title: "Custom Design Dossier fixture | MEMORA", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function CustomDossierFixturePage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <CustomDossierFixture />;
}
