import type { Metadata } from "next";
import { MyRingsWorkspace, UnavailableRing } from "@/components/account/my-rings/my-rings-workspace";
import { physicalRingId } from "@/lib/my-rings-location";

export const metadata: Metadata = { title: "Ring details | Memora", robots: { index: false, follow: false } };

export default async function PhysicalRingPage({ params }: { params: Promise<{ physicalId: string }> }) {
  const id = physicalRingId.safeParse((await params).physicalId).data;
  return id ? <MyRingsWorkspace key={id} physicalId={id} /> : <UnavailableRing />;
}
