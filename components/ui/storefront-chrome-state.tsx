"use client";

import { createContext, useContext, useLayoutEffect, type Dispatch, type SetStateAction } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { storefrontScreenKey, type StorefrontScreenState } from "@/lib/ui/storefront-navigation";

export type ActiveChromeScreen = { key: string; state: StorefrontScreenState };
export const StorefrontChromeState = createContext<Dispatch<SetStateAction<ActiveChromeScreen | undefined>> | null>(null);

/** A route owner reports an already-resolved screen. This does not resolve access. */
export function useStorefrontChromeScreen(state?: StorefrontScreenState) {
  const pathname = usePathname();
  const search = useSearchParams();
  const key = storefrontScreenKey(pathname, search);
  const setScreen = useContext(StorefrontChromeState);
  useLayoutEffect(() => {
    if (!state || !setScreen) return;
    const screen = { key, state };
    setScreen(screen);
    return () => setScreen((current) => current === screen ? undefined : current);
  }, [key, setScreen, state]);
}
