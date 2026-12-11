"use client";

import { useSearchParams } from "next/navigation";
import { ClaimsRouteLoading } from "@/components/account/account-list-loading";

export default function Loading() {
  const query = useSearchParams();
  return <ClaimsRouteLoading detail={Boolean(query.get("claim"))} guest={query.get("view") === "guest"} />;
}
