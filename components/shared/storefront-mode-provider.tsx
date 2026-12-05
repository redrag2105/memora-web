"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { StorefrontMode } from "@/lib/storefront-mode";

const StorefrontModeContext = createContext<StorefrontMode>({
  production: false,
  accountEnabled: false,
  guestCartEnabled: false,
});

export function StorefrontModeProvider({ mode, children }: { mode: StorefrontMode; children: ReactNode }) {
  return <StorefrontModeContext.Provider value={mode}>{children}</StorefrontModeContext.Provider>;
}

export function useStorefrontMode() {
  return useContext(StorefrontModeContext);
}
