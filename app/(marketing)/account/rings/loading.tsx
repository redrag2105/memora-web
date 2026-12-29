"use client";

import { usePathname } from "next/navigation";
import { CustomerRouteLoading } from "@/components/ui/customer-route-loading";
import { myRingsPath, myRingsTitle } from "@/lib/my-rings-location";

export default function Loading() {
  return <CustomerRouteLoading label={usePathname() === myRingsPath ? myRingsTitle : "Ring details"} />;
}
