"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { StorefrontLink } from "./storefront-link";

export function DesignFromScratchLink(props: Omit<ComponentProps<typeof StorefrontLink>, "href" | "prefetch" | "onNavigate">) {
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(pending.current), []);
  return <StorefrontLink {...props} href="/design/new" prefetch={false} onNavigate={(event) => {
    if (pending.current !== undefined) { event.preventDefault(); return; }
    pending.current = setTimeout(() => { pending.current = undefined; }, 4500);
  }} />;
}
