"use client";

import { useLayoutEffect } from "react";

/** Ngăn browser restore scroll position — nên đặt trong root layout */
export function ScrollManager() {
  useLayoutEffect(() => {
    if (typeof window !== "undefined") {
      window.history.scrollRestoration = "manual";
      window.scrollTo(0, 0);
    }
  }, []);
  return null;
}
