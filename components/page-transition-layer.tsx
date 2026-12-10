"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { collectionOpeningTone } from "@/components/collection/collection-split-layout";
import { gsap } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

const collectionPath = "/collection";
type NavigationOptions = { replace?: boolean; scroll?: boolean; source?: HTMLAnchorElement | null };
const PendingNavigationContext = createContext<string | null>(null);
const NavigateContext = createContext<((href: string, options?: NavigationOptions) => void) | null>(null);
type LeaveBlocker = (href: string, proceed: () => void) => boolean;
const RegisterNavigationBlocker = createContext<((blocker: LeaveBlocker) => () => void) | null>(null);

export function useStorefrontNavigationBlocker() {
  return useContext(RegisterNavigationBlocker);
}

export function useStorefrontNavigation() {
  return useContext(NavigateContext);
}

export function usePendingStorefrontRoute() {
  return useContext(PendingNavigationContext);
}

function expandFromLink(anchor: HTMLAnchorElement, onCovered: () => void) {
  const rect = anchor.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const overlay = document.createElement("div");
  const computed = getComputedStyle(anchor);
  overlay.className = "memora-page-transition-overlay";
  overlay.setAttribute("aria-hidden", "true");
  Object.assign(overlay.style, {
    position: "fixed",
    top: `${rect.top}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    backgroundColor: anchor.dataset.pageTransitionColor || computed.backgroundColor,
    borderRadius: computed.borderRadius,
    pointerEvents: "none",
    zIndex: "130",
  });
  const tint = document.createElement("div");
  Object.assign(tint.style, {
    position: "absolute",
    inset: "0",
    borderRadius: "inherit",
    backgroundColor: collectionOpeningTone,
    opacity: "0",
  });
  overlay.appendChild(tint);
  document.body.appendChild(overlay);

  const scale = Math.max(window.innerWidth / rect.width, window.innerHeight / rect.height) * 1.42;
  const x = (window.innerWidth - rect.width) / 2 - rect.left;
  const y = (window.innerHeight - rect.height) / 2 - rect.top;
  let covered = false;
  let fade: Animation | undefined;
  const expansion = gsap.timeline({
    onComplete: () => {
      covered = true;
      onCovered();
    },
  })
    .to(overlay, { x, y, scale, duration: 1.15, ease: "expo.inOut", force3D: true }, 0)
    .to(tint, { opacity: 1, duration: 0.38, ease: "power2.inOut" }, 0.45);

  return {
    reveal() {
      if (!covered || fade || !overlay.isConnected) return;
      fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 260, easing: "cubic-bezier(0.22,1,0.36,1)", fill: "both",
      });
      fade.addEventListener("finish", () => overlay.remove(), { once: true });
    },
    cancel() {
      expansion.kill();
      fade?.cancel();
      overlay.remove();
    },
  };
}

export function NavigationFeedbackProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [destination, setDestination] = useState<{ from: string; to: string; search: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const circle = useRef<ReturnType<typeof expandFromLink>>(undefined);
  const blocker = useRef<LeaveBlocker | null>(null);
  const register = useCallback((guard: LeaveBlocker) => {
    blocker.current = guard;
    return () => { if (blocker.current === guard) blocker.current = null; };
  }, []);
  const pending = isPending && destination?.from === pathname ? destination : null;
  const pendingPath = pending?.to ?? null;
  const collectionVisible = pathname === collectionPath || pendingPath === collectionPath;

  // The layout effect runs after the destination or its skeleton replaces Home in the DOM.
  useLayoutEffect(() => {
    if (collectionVisible) circle.current?.reveal();
    else if (pathname !== "/") circle.current?.cancel();
  }, [collectionVisible, pathname]);

  useEffect(() => {
    const stop = () => {
      circle.current?.cancel();
      circle.current = undefined;
    };
    const restoreHistory = () => {
      stop();
      setDestination(null);
    };
    window.addEventListener("popstate", restoreHistory);
    return () => {
      window.removeEventListener("popstate", restoreHistory);
      stop();
    };
  }, []);

  const navigate = useCallback((href: string, { replace, scroll, source }: NavigationOptions = {}) => {
    const openDestination = () => {
      const { pathname: to, search } = new URL(href, window.location.href);
      setDestination(to === pathname ? null : { from: pathname, to, search });
      startTransition(() => {
        if (replace) router.replace(href, { scroll });
        else router.push(href, { scroll });
      });
    };
    const proceed = () => {
      circle.current?.cancel();
      circle.current = source && !prefersReducedMotion() ? expandFromLink(source, openDestination) : undefined;
      if (!circle.current) openDestination();
    };
    if (!blocker.current?.(href, proceed)) proceed();
  }, [pathname, router]);

  return (
    <NavigateContext.Provider value={navigate}>
      <RegisterNavigationBlocker.Provider value={register}>
        <PendingNavigationContext.Provider value={pending ? pending.to + pending.search : null}>{children}</PendingNavigationContext.Provider>
      </RegisterNavigationBlocker.Provider>
    </NavigateContext.Provider>
  );
}
