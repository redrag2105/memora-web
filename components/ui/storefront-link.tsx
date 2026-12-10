"use client";

import Link from "next/link";
import { useCallback, useRef, type ComponentProps } from "react";
import { followLocalAnchor, useStorefrontNavigation } from "@/components/page-transition-layer";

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
        const link = anchor.current;
        if (cancelled || !navigation || !link) return;
        const url = new URL(link.href);
        if (scroll !== false && followLocalAnchor(url, replace)) {
          event.preventDefault();
          return;
        }
        if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
        const animateCollection = link.dataset.pageTransition === "collection" &&
          url.pathname === "/collection" && window.location.pathname === "/";
        event.preventDefault();
        navigation(url.pathname + url.search + url.hash, { replace, scroll, source: animateCollection ? link : undefined });
      }}
    />
  );
}
