"use client";

import { browserNavigation, useDirtyNavigation } from "@/components/ui/use-dirty-navigation";

export function backToRingFolio(href: string, fallback: () => void) {
  const navigation = browserNavigation();
  const current = navigation?.currentEntry?.index;
  const previous = navigation?.entries().find((entry) => entry.index === (current ?? 0) - 1);
  if (previous?.url === new URL(href, window.location.origin).href) window.history.back();
  else fallback();
}

export function useDirtyOrderNavigation(dirty: boolean, requestLeave: (continueTo: () => void) => void) {
  return useDirtyNavigation({ dirty, unload: dirty, onLeave: ({ proceed }) => {
    requestLeave(() => { void Promise.resolve(proceed()).catch(() => undefined); });
  } });
}
