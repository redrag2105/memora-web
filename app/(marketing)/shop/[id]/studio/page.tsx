"use client";

import { useParams } from "next/navigation";
import { RingStudioPage } from "@/components/shop/ring-studio-page";

export default function ProductRingStudioPage() {
  const params = useParams();
  const productId = params.id as string;

  return <RingStudioPage productId={productId} />;
}
