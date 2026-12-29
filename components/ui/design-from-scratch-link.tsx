"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { StorefrontLink } from "./storefront-link";

export const originalDesignEntryPath = "/design/new";

export function newOriginalDesignPath() {
  return typeof crypto.randomUUID === "function"
    ? `${originalDesignEntryPath}/${crypto.randomUUID()}`
    : originalDesignEntryPath;
}

export function DesignFromScratchLink(props: Omit<ComponentProps<typeof StorefrontLink>, "href" | "prefetch" | "onNavigate">) {
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(pending.current), []);
  return <StorefrontLink {...props} href={originalDesignEntryPath} prefetch={false} onNavigate={(event) => {
    if (pending.current !== undefined) { event.preventDefault(); return; }
    pending.current = setTimeout(() => { pending.current = undefined; }, 4500);
  }} />;
}
