"use client";

import { useSearchParams } from "next/navigation";
import { MemoryRouteLoading } from "@/components/account/account-list-loading";

export default function Loading() {
  return <MemoryRouteLoading detail={Boolean(useSearchParams().get("card"))} />;
}
