"use client";

import { usePathname } from "next/navigation";
import { StorefrontRouteLoading } from "@/components/ui/storefront-route-loading";

export default function Loading() {
  const pathname = usePathname();
  return <StorefrontRouteLoading pathname={pathname} />;
}
