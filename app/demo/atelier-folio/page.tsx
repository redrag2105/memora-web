import { notFound } from "next/navigation";
import { FolioPreview } from "./preview";

export const metadata = { title: "Atelier Folio components | Memora", robots: { index: false, follow: false } };

export default function AtelierFolioPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <FolioPreview />;
}
