import React from "react";
import { getOrders } from "@/server/queries/order-queries";
import { Package, Home } from "lucide-react";
import Link from "next/link";
import OrdersClient from "@/components/orders/orders-client";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function OrdersPage() {
  const cookieStore = await cookies();
  const isAuthenticated =
    cookieStore.has("accessToken") || cookieStore.has("access_token");

  if (!isAuthenticated) {
    redirect("/login?redirect=/orders");
  }

  const orders = await getOrders();

  return (
    <div className="min-h-screen bg-paper-dark/20 pt-28 pb-20">
      <div className="mx-auto max-w-4xl px-6">
        {/* Header with Back to Home */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-orchid-main/10 p-2">
              <Package className="h-6 w-6 text-orchid-main" />
            </div>
            <div>
              <h1 className="font-serif text-3xl font-bold text-ink">
                My Orders
              </h1>
              <p className="mt-1 text-sm text-ink-light">
                Manage and track your orders
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white px-4 py-2 text-sm font-medium text-ink shadow-sm transition-all hover:border-orchid-main/30 hover:text-orchid-main"
          >
            <Home className="h-4 w-4" />
            Back to Sanctuary
          </Link>
        </div>

        <OrdersClient initialOrders={orders} />
      </div>
    </div>
  );
}
