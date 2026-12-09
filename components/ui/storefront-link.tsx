"use client";

import Link from "next/link";
import { useCallback, useRef, type ComponentProps } from "react";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

export function StorefrontLink({ href, replace, scroll, onNavigate, ref, ...props }: ComponentProps<typeof Link>) {
  const navigation = useStorefrontNavigation();
  const anchor = useRef<HTMLAnchorElement>(null);
  const setAnchor = useCallback((node: HTMLAnchorElement | null) => {
    anchor.current = node;
    if (typeof ref === "function") return ref(node);
    if (ref) ref.current = node;
  }, [ref]);
  return (
    <Link {...props} href={href} replace={replace} scroll={scroll}
      ref={setAnchor}
      onNavigate={(event) => {
        let cancelled = false;
        onNavigate?.({ preventDefault: () => { cancelled = true; event.preventDefault(); } });
        if (cancelled || !navigation || anchor.current?.dataset.pageTransition !== "collection" || prefersReducedMotion()) return;
        const url = new URL(anchor.current.href);
        if (url.origin !== window.location.origin || url.pathname !== "/collection" || window.location.pathname !== "/") return;
        event.preventDefault();
        navigation(url.pathname + url.search + url.hash, { replace, scroll, source: anchor.current });
      }}
    />
  );
}
