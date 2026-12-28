import type { Metadata } from "next";
import { MyJewelryWorkspace } from "@/components/account/my-jewelry/my-jewelry-workspace";
import { physicalRingId } from "@/lib/my-jewelry-location";

export const metadata: Metadata = { title: "My Jewelry | Memora", robots: { index: false, follow: false } };

export default async function MyJewelryPage({ searchParams }: { searchParams: Promise<{ selected?: string | string[] }> }) {
  const { selected } = await searchParams;
  return <MyJewelryWorkspace selected={physicalRingId.safeParse(selected).data} />;
}
