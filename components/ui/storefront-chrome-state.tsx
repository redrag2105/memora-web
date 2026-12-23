"use client";

import { createContext, useContext, useEffect, type Dispatch, type SetStateAction } from "react";
import { usePathname } from "next/navigation";
import type { StorefrontScreenState } from "@/lib/ui/storefront-navigation";

export type ActiveChromeScreen = { pathname: string; state: StorefrontScreenState };
export const StorefrontChromeState = createContext<Dispatch<SetStateAction<ActiveChromeScreen | undefined>> | null>(null);

/** A route owner reports an already-resolved screen. This does not resolve access. */
export function useStorefrontChromeScreen(state?: StorefrontScreenState) {
  const pathname = usePathname();
  const setScreen = useContext(StorefrontChromeState);
  useEffect(() => {
    if (!state || !setScreen) return;
    const screen = { pathname, state };
    setScreen(screen);
    return () => setScreen((current) => current === screen ? undefined : current);
  }, [pathname, setScreen, state]);
}
