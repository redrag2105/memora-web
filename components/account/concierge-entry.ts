"use client";

import { createContext, useContext } from "react";

export const ConciergeEntry = createContext<{ id: string; open: boolean; show: (trigger: HTMLElement) => void } | null>(null);

export function useConciergeEntry() {
  return useContext(ConciergeEntry);
}
