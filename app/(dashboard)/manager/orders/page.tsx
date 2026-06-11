"use client";

import { Suspense } from "react";
import OrdersPageContent from "./page-content";

export default function OrdersPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <OrdersPageContent />
    </Suspense>
  );
}


