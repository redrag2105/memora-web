"use client";

import { Suspense } from "react";
import TransactionsPageContent from "./page-content";

export default function TransactionsPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <TransactionsPageContent />
    </Suspense>
  );
}


