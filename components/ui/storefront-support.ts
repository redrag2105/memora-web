"use client";

import { createContext, createElement, useContext, type ReactNode } from "react";
import type { StorefrontSupport } from "@/lib/ui/storefront-links";

const StorefrontSupportContext = createContext<StorefrontSupport>({ consultation: false });

export function StorefrontSupportProvider({ support, children }: { support: StorefrontSupport; children: ReactNode }) {
  return createElement(StorefrontSupportContext.Provider, { value: support }, children);
}

export function useStorefrontSupport() {
  return useContext(StorefrontSupportContext);
}
