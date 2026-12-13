"use client";

import { useEffect } from "react";
import { acquireScrollPause } from "@/components/landing/lenis-scroll-bridge";

let lockCount = 0;
let previousOverflow = "";

export function acquireDialogScrollLock() {
  const resume = acquireScrollPause();
  let locked = true;
  if (++lockCount === 1) {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  return () => {
    if (!locked) return;
    locked = false;
    if (--lockCount === 0) document.body.style.overflow = previousOverflow;
    resume();
  };
}

export function useDialogScrollLock(enabled = true) {
  useEffect(() => enabled ? acquireDialogScrollLock() : undefined, [enabled]);
}
