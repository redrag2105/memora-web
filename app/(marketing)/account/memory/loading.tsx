"use client";

import { useSearchParams } from "next/navigation";
import { MemoryRouteLoading } from "@/components/account/account-list-loading";

export default function Loading() {
  const search = useSearchParams();
  return <MemoryRouteLoading detail={Boolean(search.get("card"))} showcase={!search.has("mode") && !search.has("tab")} />;
}
