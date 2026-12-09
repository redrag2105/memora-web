"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

const menuTransitions = "border-radius,background-color,box-shadow,border-color";

export function useStorefrontMenu(pathname: string) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const [menu, setMenu] = useState({ pathname, open: false });
  if (menu.pathname !== pathname) setMenu({ pathname, open: false });
  const isOpen = menu.pathname === pathname && menu.open;

  const closeMenu = useCallback(() => {
    if (!isOpen || !containerRef.current) return;
    containerRef.current.style.transitionProperty = menuTransitions;
    timeline.current?.reverse();
    if (prefersReducedMotion()) timeline.current?.progress(0).pause();
    setMenu({ pathname, open: false });
  }, [isOpen, pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      closeMenu();
      menuButton.current?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", escape);
    };
  }, [isOpen, closeMenu]);

  useGSAP(() => {
    const shell = containerRef.current;
    const content = contentRef.current;
    if (!shell || !content) return;
    gsap.set(content, { autoAlpha: 0 });
    const animation = gsap.timeline({
      paused: true,
      onComplete: () => { shell.style.removeProperty("transition-property"); },
      onReverseComplete: () => {
        shell.style.removeProperty("width");
        shell.style.removeProperty("height");
        shell.style.removeProperty("transition-property");
        content.style.opacity = "0";
        content.style.visibility = "hidden";
      },
    });
    animation.set(content, { autoAlpha: 1 }, 0)
      .to(shell, { width: "96vw", duration: 0.6, ease: "power3.inOut" })
      .to(shell, { height: "85dvh", duration: 0.6, ease: "power3.inOut" }, "-=0.2")
      .fromTo(".nav-link-item", { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, ease: "power2.out" }, "-=0.24")
      .fromTo(".nav-sidebar, .nav-mobile-footer", { opacity: 0, y: 5 }, { opacity: 1, y: 0, duration: 0.28 }, "<");
    timeline.current = animation;
    return () => {
      timeline.current = null;
      shell.style.removeProperty("width");
      shell.style.removeProperty("height");
      shell.style.removeProperty("transition-property");
    };
  }, { scope: containerRef, dependencies: [pathname], revertOnUpdate: true });

  function toggleMenu() {
    if (isOpen) {
      closeMenu();
      return;
    }
    const shell = containerRef.current;
    const animation = timeline.current;
    if (!shell || !animation) return;
    shell.style.transitionProperty = menuTransitions;
    if (!animation.progress()) {
      const { width, height } = shell.getBoundingClientRect();
      shell.style.width = `${width}px`;
      shell.style.height = `${height}px`;
      animation.invalidate();
    }
    animation.play();
    if (prefersReducedMotion()) animation.progress(1).pause();
    setMenu({ pathname, open: true });
  }

  return { containerRef, contentRef, menuButton, isOpen, closeMenu, toggleMenu };
}
