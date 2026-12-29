"use client";

import { usePathname } from "next/navigation";
import { StorefrontRouteLoading } from "@/components/ui/storefront-route-loading";

export default function DesignLoading() {
  return <StorefrontRouteLoading pathname={usePathname()} />;
}
