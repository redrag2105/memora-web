"use client";

import { useEffect } from "react";
import { acquireScrollPause } from "@/components/landing/lenis-scroll-bridge";

let lockCount = 0;

export function acquireDialogScrollLock() {
  const resume = acquireScrollPause();
  let locked = true;
  if (++lockCount === 1) {
    document.documentElement.setAttribute("data-dialog-scroll-lock", "");
  }
  return () => {
    if (!locked) return;
    locked = false;
    if (--lockCount === 0) document.documentElement.removeAttribute("data-dialog-scroll-lock");
    resume();
  };
}

export function useDialogScrollLock(enabled = true) {
  useEffect(() => enabled ? acquireDialogScrollLock() : undefined, [enabled]);
}
