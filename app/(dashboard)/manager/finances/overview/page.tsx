"use client";

import { Suspense } from "react";
import FinanceOverviewContent from "./page-content";

export default function FinanceOverviewPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <FinanceOverviewContent />
    </Suspense>
  );
}


