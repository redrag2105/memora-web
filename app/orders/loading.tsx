"use client";

import { useSearchParams } from "next/navigation";
import { OrdersRouteLoading } from "@/components/account/orders/order-gallery-loading";

export default function Loading() {
  const search = useSearchParams();
  return <OrdersRouteLoading guest={search.get("view") === "guest"} orderId={search.get("order") ?? undefined}
    ringOrderId={search.get("ring") && !search.get("claim") ? search.get("order") ?? undefined : undefined} />;
}
