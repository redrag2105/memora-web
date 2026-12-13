"use client";

import { useEffect } from "react";
import { acquireScrollPause } from "@/components/landing/lenis-scroll-bridge";

let lockCount = 0;
let previousOverflow = "";

export function useDialogScrollLock(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const resume = acquireScrollPause();
    if (++lockCount === 1) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    return () => {
      if (--lockCount === 0) document.body.style.overflow = previousOverflow;
      resume();
    };
  }, [enabled]);
}
