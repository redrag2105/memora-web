"use client";

import { createContext } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import styles from "./cart-workspace.module.css";

export const bagTabs = [
  ["bag", "Shopping Bag"],
  ["deposit", "Awaiting Deposit"],
  ["designs", "My Designs"],
] as const;

export type BagTab = typeof bagTabs[number][0];

export const CartWorkspaceContext = createContext<BagTab | null>(null);

export function CartWorkspaceNavigation({ tab, search }: { tab: BagTab; search: string }) {
  return <nav aria-label="Shopping workspace" className={styles.tabs}>
    {bagTabs.map(([id, label]) => {
      const query = new URLSearchParams(search);
      if (id === "bag") query.delete("tab");
      else query.set("tab", id);
      if (id !== "deposit") { query.delete("checkout"); query.delete("view"); }
      if (id !== "designs") { query.delete("design"); query.delete("resume"); }
      return <StorefrontLink key={id} href={query.size ? `/cart?${query}` : "/cart"} scroll={false}
        aria-current={tab === id ? "page" : undefined}>{label}</StorefrontLink>;
    })}
  </nav>;
}
