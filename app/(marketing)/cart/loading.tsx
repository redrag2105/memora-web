"use client";

import { useSearchParams } from "next/navigation";
import { CartWorkspaceLoading } from "@/components/cart/cart-workspace";

export default function LoadingCart() {
  const search = useSearchParams();
  return <CartWorkspaceLoading tab={search.get("tab")} studioReturn={search.get("studio")} />;
}
