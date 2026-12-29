"use client";

import { createContext, useContext } from "react";

export const ConciergeEntry = createContext<{ id: string; open: boolean; show: (trigger: HTMLElement, mode?: "help" | "ai") => void } | null>(null);

export function useConciergeEntry() {
  return useContext(ConciergeEntry);
}
