"use client";

import { usePathname } from "next/navigation";
import { CustomerRouteLoading } from "@/components/ui/customer-route-loading";
import { myJewelryPath } from "@/lib/my-jewelry-location";

export default function Loading() {
  return <CustomerRouteLoading label={usePathname() === myJewelryPath ? "My jewelry" : "Ring details"} />;
}
