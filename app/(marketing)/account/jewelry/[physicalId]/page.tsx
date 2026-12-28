import type { Metadata } from "next";
import { MyJewelryWorkspace, UnavailableRing } from "@/components/account/my-jewelry/my-jewelry-workspace";
import { physicalRingId } from "@/lib/my-jewelry-location";

export const metadata: Metadata = { title: "Ring details | Memora", robots: { index: false, follow: false } };

export default async function PhysicalRingPage({ params }: { params: Promise<{ physicalId: string }> }) {
  const id = physicalRingId.safeParse((await params).physicalId).data;
  return id ? <MyJewelryWorkspace key={id} physicalId={id} /> : <UnavailableRing />;
}
