import type { Metadata } from "next";
import { SizeGuidePage } from "@/components/sizing/size-guide-page";

export const metadata: Metadata = {
  title: "Ring Size Guide | Memora",
  description:
    "Measure your ring size with diameter or circumference, then match it to Memora’s atelier size chart.",
};

export default async function SizingPage({ searchParams }: { searchParams: Promise<{ scale?: string }> }) {
  const { scale } = await searchParams;
  return <SizeGuidePage memoraScale={scale === "memora"} />;
}
