"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "./navbar";
import { storefrontNavbarFloatsAtTop, storefrontNavigation } from "@/lib/ui/storefront-navigation";

export function StorefrontFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const navigation = storefrontNavigation(pathname);
  return <>
    {navigation !== "focused" && <>
      <a href="#storefront-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-3 focus:z-[95] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-ring-primary">
        Skip to content
      </a>
      <Navbar key={pathname} floatingAtTop={storefrontNavbarFloatsAtTop(pathname)} />
    </>}
    <div id="storefront-content" tabIndex={-1} className={navigation === "reserved" ? "scroll-mt-16 bg-ring-background pt-16" : undefined}>
      {children}
    </div>
  </>;
}
