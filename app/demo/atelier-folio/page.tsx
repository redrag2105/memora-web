import { notFound } from "next/navigation";
import { FolioPreview, UnsavedChangesPreview } from "./preview";

export const metadata = { title: "Atelier Folio components | Memora", robots: { index: false, follow: false } };

export default async function AtelierFolioPreviewPage({ searchParams }: { searchParams: Promise<{ workspace?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  if ((await searchParams).workspace === "1") return <UnsavedChangesPreview />;
  return <FolioPreview />;
}
