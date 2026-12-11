import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { WebArDemo } from "@/components/account/webar-demo";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { memoryLayout } from "@/lib/memory-kit";
import { isWebArDemoRequest } from "@/server/qa/webar-demo-config";

export const metadata: Metadata = {
  title: "WebAR QA | Memora",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";
export const viewport: Viewport = { viewportFit: "cover" };

export default async function WebArDemoPage() {
  if (!isWebArDemoRequest(await headers())) notFound();
  const layout = memoryLayout({ kitTemplateId: "pocket-sunshine", templateVersion: 1 });
  if (!layout) notFound();

  return <main lang="vi" className="min-h-svh bg-ring-background px-5 pt-[env(safe-area-inset-top)] pb-[max(2rem,env(safe-area-inset-bottom))] text-ring-primary">
    <header className="mx-auto max-w-xl py-6"><MemoraLogo /></header>
    <WebArDemo layout={layout} />
  </main>;
}
