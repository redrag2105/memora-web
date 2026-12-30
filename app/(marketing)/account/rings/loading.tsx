"use client";

import { usePathname } from "next/navigation";
import { MyRingsLoading } from "@/components/account/my-rings/my-rings-loading";
import { myRingsPath } from "@/lib/my-rings-location";

export default function Loading() {
  return <MyRingsLoading detail={usePathname() !== myRingsPath} />;
}
