"use client";

import { createContext, useContext, type ReactNode } from "react";

const OrderWriteScope = createContext(false);

export function OrderWriteBoundary({ stale, children }: { stale: boolean; children: ReactNode }) {
  return <OrderWriteScope.Provider value={stale}>{children}</OrderWriteScope.Provider>;
}

export function useOrderWritesBlocked() {
  return useContext(OrderWriteScope);
}
