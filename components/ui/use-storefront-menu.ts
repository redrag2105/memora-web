"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { subscribeScroll } from "@/components/landing/lenis-scroll-bridge";
import { CustomEase, gsap, useGSAP } from "@/lib/gsap-setup";
import { acquireDialogScrollLock } from "@/lib/ui/use-dialog-scroll-lock";
import { reducedMotionQuery } from "@/lib/motion";
import { isProductDetailPath } from "@/lib/ui/storefront-navigation";

const flat = { compact: 0, inset: 0, drop: 0, reveal: 0, radius: 0 };
const compact = { compact: 1, inset: 1, drop: 1, reveal: 0, radius: 27 };
const legacyCompactWidth = 440;
const productCompactAt = 88;
const productExpandAt = 24;
const homeExpandAt = 32;
const homeCompactAt = 48;

// Shape the width and height separately so interrupted morphs keep a continuous edge.
const menuWidthCurve = "M0,0 C0.036,0 0.28,0 0.328,0.024 C0.429,0.076 0.461,0.221 0.566,0.542 C0.572,0.562 0.693,1 1,1";
const menuHeightCurve = "M0,0 C0.169,0 0.216,0 0.42,0.015 C0.539,0.023 0.575,0.398 0.621,0.552 C0.668,0.71 0.725,1 1,1";

export function useStorefrontMenu(pathname: string, morph: boolean, blocked: boolean) {
  const frameRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const driveMenu = useRef<(open: boolean) => void>(null);
  const unlockForNavigation = useRef<() => void>(null);
  const [isAtTop, setAtTop] = useState(true);
  const [panelExpanded, setPanelExpanded] = useState(false);
  const [panelReady, setPanelReady] = useState(false);
  const [menu, setMenu] = useState({ pathname, morph, open: false });
  if (menu.pathname !== pathname || menu.morph !== morph || blocked && menu.open) {
    setMenu({ pathname, morph, open: false });
  }
  const isOpen = !blocked && menu.pathname === pathname && menu.morph === morph && menu.open;

  const closeMenu = useCallback(() => {
    setMenu((previous) => previous.open ? { ...previous, open: false } : previous);
  }, []);

  const navigateFromMenu = useCallback(() => {
    unlockForNavigation.current?.();
    closeMenu();
  }, [closeMenu]);

  function toggleMenu() {
    if (!blocked) setMenu((previous) => ({ pathname, morph, open: !previous.open }));
  }

  useGSAP((_, contextSafe) => {
    const wrapper = frameRef.current;
    const shell = shellRef.current;
    const panel = panelRef.current;
    const header = shell?.querySelector("header");
    const brand = header?.querySelector<HTMLElement>("[data-nav-brand]");
    const primary = header?.querySelector<HTMLElement>("[data-nav-primary]");
    const actions = header?.querySelector<HTMLElement>("[data-nav-actions]");
    if (!contextSafe || !wrapper || !shell || !panel || !header || !brand || !primary || !actions) return;

    const reduced = window.matchMedia(reducedMotionQuery);
    const geometry = { ...flat };
    const compactSize = { width: legacyCompactWidth };
    const widthMotion = { duration: .61, ease: CustomEase.create("", menuWidthCurve) };
    const home = pathname === "/";
    const productDetail = isProductDetailPath(pathname);
    const scrollWidthMotion = home ? { duration: .36, ease: "power2.out" }
      : productDetail ? { duration: .28, ease: "power2.out" } : widthMotion;
    const expandAt = home ? homeExpandAt : productDetail ? productExpandAt : 50;
    const compactAt = home ? homeCompactAt : productDetail ? productCompactAt : 50;
    const links = panel.querySelectorAll("[data-nav-link]");
    const aside = panel.querySelectorAll("[data-nav-aside]");
    let viewportWidth = 0;
    let measuredWidth = 0;
    let compactHeight = 54;
    let compactRadius = compact.radius;
    let gutter = 0;
    let headerHeight = 0;
    let panelHeight = 0;
    let primaryWidth = 0;
    let primaryVisible = false;
    let compactSettled = false;
    let primaryMinShell = 0;
    let atTop = !morph || window.scrollY < compactAt;
    let wantedOpen = false;
    let menuEngaged = false;
    let scrollMotion: gsap.core.Tween | undefined;
    let contentResize: gsap.core.Tween | undefined;
    let releaseScroll: (() => void) | undefined;
    const unlock = () => {
      releaseScroll?.();
      releaseScroll = undefined;
    };
    unlockForNavigation.current = unlock;

    const clearGeometry = () => {
      for (const property of ["width", "height", "translate", "border-radius", "--nav-drawn-height", "--nav-compact-progress"]) {
        shell.style.removeProperty(property);
      }
    };
    // Measure only on resize. The menu content keeps its open dimensions throughout the reveal.
    const draw = () => {
      const floatingWidth = viewportWidth - gutter * 2;
      const width = viewportWidth - gutter * 2 * geometry.inset - Math.max(0, floatingWidth - compactSize.width) * geometry.compact;
      const fits = primaryWidth > 0 && width >= primaryMinShell && geometry.compact < 0.12;
      if (primaryVisible !== fits) {
        primaryVisible = fits;
        shell.toggleAttribute("data-primary-ready", fits);
      }
      if (!morph && !menuEngaged) {
        clearGeometry();
        return;
      }
      shell.style.width = `${width}px`;
      const height = headerHeight - (headerHeight - compactHeight) * geometry.compact;
      const settled = geometry.compact >= .999 && !menuEngaged;
      if (compactSettled !== settled) {
        compactSettled = settled;
        shell.toggleAttribute("data-nav-settled", settled);
      }
      shell.style.setProperty("--nav-drawn-height", height + "px");
      shell.style.setProperty("--nav-compact-progress", String(geometry.compact));
      shell.style.height = height + panelHeight * geometry.reveal + "px";
      shell.style.translate = `0 ${gutter * geometry.drop}px`;
      shell.style.borderRadius = `${geometry.radius}px`;
    };

    const measure = () => {
      const width = wrapper.clientWidth;
      const resized = viewportWidth !== width;
      viewportWidth = width;
      const tokens = getComputedStyle(shell);
      const luminous = shell.hasAttribute("data-luminous");
      const number = (property: string) => Number.parseFloat(tokens.getPropertyValue(property));
      gutter = number("--nav-gutter");
      compactHeight = luminous ? 52 : 54;
      compactRadius = luminous ? 26 : compact.radius;
      headerHeight = wrapper.clientHeight;
      panelHeight = panel.offsetHeight;
      primaryWidth = primary.offsetWidth;
      // Read the two endpoint widths without changing the current animation frame.
      actions.style.setProperty("--nav-action-progress", "0");
      const wideActions = actions.offsetWidth;
      actions.style.setProperty("--nav-action-progress", "1");
      const compactActions = actions.getBoundingClientRect().width;
      actions.style.removeProperty("--nav-action-progress");
      const widePadding = parseFloat(getComputedStyle(header).paddingInlineStart);
      primaryMinShell = primaryWidth + 2 * (Math.max(brand.offsetWidth, wideActions) + widePadding + 18);
      const maxWidth = width - gutter * 2;
      // Leave room for the inbox while session resolution can add it to the row.
      const inboxAllowance = luminous && number("--nav-reserve-inbox") === 1
        ? number("--nav-compact-icon") + number("--nav-compact-utility-gap") : 0;
      const desired = luminous
        ? Math.min(maxWidth, Math.ceil(compactActions + number("--nav-compact-symbol")
          + number("--nav-brand-clearance") + number("--nav-compact-start") + number("--nav-compact-end") + 2 + inboxAllowance))
        : Math.min(maxWidth, legacyCompactWidth);
      if (measuredWidth !== desired) {
        contentResize?.kill();
        if (measuredWidth && !resized && geometry.compact && !reduced.matches) {
          contentResize = gsap.to(compactSize, { width: desired, duration: .24, ease: "power2.out", onUpdate: draw });
        } else {
          compactSize.width = desired;
        }
        measuredWidth = desired;
        shell.style.setProperty("--nav-compact-width", desired + "px");
      }
      draw();
    };
    const closedGeometry = () => atTop ? flat : { ...compact, radius: compactRadius };

    Object.assign(geometry, closedGeometry());
    measure();
    Object.assign(geometry, closedGeometry());
    draw();
    setAtTop(atTop);
    setPanelExpanded(false);
    setPanelReady(false);
    let actionInlineSize = actions.getBoundingClientRect().width;
    const resize = new ResizeObserver((entries) => {
      let needsMeasure = false;
      for (const entry of entries) {
        if (entry.target !== actions) {
          needsMeasure = true;
          continue;
        }
        const inlineSize = entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
        if (inlineSize === actionInlineSize) continue;
        actionInlineSize = inlineSize;
        needsMeasure ||= !scrollMotion?.isActive() && !menuEngaged;
      }
      if (needsMeasure) measure();
    });
    resize.observe(wrapper);
    resize.observe(panel);
    resize.observe(primary);
    resize.observe(actions);
    const sessionState = new MutationObserver(measure);
    sessionState.observe(shell, { attributeFilter: ["data-nav-session-pending", "data-nav-signed-in"] });

    const moveClosed = contextSafe(() => {
      scrollMotion?.kill();
      const next = closedGeometry();
      if (reduced.matches) {
        Object.assign(geometry, next);
        draw();
        return;
      }
      scrollMotion = gsap.to(geometry, { ...next, ...scrollWidthMotion, onUpdate: draw, onComplete: measure });
    });

    const finishClose = () => {
      menuEngaged = false;
      unlock();
      panel.style.visibility = "hidden";
      setPanelExpanded(false);
      const next = closedGeometry();
      if (geometry.compact !== next.compact || geometry.radius !== next.radius) moveClosed();
      else measure();
    };

    // Keep one reversible sequence. Its starting frame follows the current scroll morph.
    const start = { ...geometry };
    const phase = { width: 0, drop: 0, height: 0 };
    const drawMenu = () => {
      if (!menuEngaged) return;
      geometry.compact = gsap.utils.interpolate(start.compact, 0, phase.width);
      geometry.inset = gsap.utils.interpolate(start.inset, 1, phase.width);
      geometry.drop = gsap.utils.interpolate(start.drop, 1, phase.drop);
      geometry.reveal = phase.height;
      const cornerProgress = viewportWidth - 2 * gutter > legacyCompactWidth ? phase.width : phase.height;
      geometry.radius = gsap.utils.interpolate(start.radius, 24, cornerProgress);
      draw();
    };
    const menuMotion = gsap.timeline({ paused: true, onUpdate: drawMenu,
      onComplete: () => setPanelReady(true), onReverseComplete: finishClose })
      .to(phase, { width: 1, ...widthMotion }, 0)
      .to(phase, { drop: 1, duration: .5, ease: "power2.inOut" }, 0)
      .to(phase, { height: 1, duration: .87, ease: CustomEase.create("", menuHeightCurve) }, .15)
      .fromTo(links, { y: 50, opacity: 0 }, { y: 0, opacity: 1, stagger: .05, duration: .36, ease: "power2.out" }, .21)
      .fromTo(aside, { x: 20, opacity: 0 }, { x: 0, opacity: 1, duration: .5, ease: "power2.out" }, .21);

    driveMenu.current = contextSafe((open: boolean) => {
      wantedOpen = open;
      if (open) releaseScroll ??= acquireDialogScrollLock();
      else setPanelReady(false);
      if (open && !menuEngaged) {
        scrollMotion?.kill();
        Object.assign(start, geometry);
        menuEngaged = true;
        panel.style.visibility = "visible";
        setPanelExpanded(true);
      }
      if (!menuEngaged) return;
      if (reduced.matches) {
        menuMotion.pause().progress(open ? 1 : 0);
        if (open) setPanelReady(true);
        else if (menuEngaged) finishClose();
      } else if (open) {
        if (menuMotion.progress() === 1) setPanelReady(true);
        menuMotion.timeScale(1).play();
      } else if (menuMotion.time() > 0) {
        menuMotion.timeScale(1).reverse();
      } else {
        finishClose();
      }
    });

    const updateAtTop = (scrollY: number) => {
      const next = scrollY <= expandAt || (atTop && scrollY < compactAt);
      if (next === atTop) return;
      atTop = next;
      setAtTop(next);
      if (!menuEngaged) moveClosed();
    };
    const useDocumentScroll = home || productDetail;
    const onDocumentScroll = () => updateAtTop(window.scrollY);
    const unsubscribe = !morph || useDocumentScroll
      ? undefined
      : subscribeScroll(updateAtTop);
    if (morph && useDocumentScroll) window.addEventListener("scroll", onDocumentScroll, { passive: true });
    const updateMotion = () => {
      if (!reduced.matches) return;
      if (menuEngaged) driveMenu.current?.(wantedOpen);
      else moveClosed();
    };
    reduced.addEventListener("change", updateMotion);
    return () => {
      unsubscribe?.();
      if (useDocumentScroll) window.removeEventListener("scroll", onDocumentScroll);
      resize.disconnect();
      sessionState.disconnect();
      contentResize?.kill();
      reduced.removeEventListener("change", updateMotion);
      driveMenu.current = null;
      unlockForNavigation.current = null;
      unlock();
      panel.style.removeProperty("visibility");
      shell.removeAttribute("data-primary-ready");
      shell.removeAttribute("data-nav-settled");
      clearGeometry();
      shell.style.removeProperty("--nav-compact-width");
    };
  }, { scope: shellRef, dependencies: [pathname, morph], revertOnUpdate: true });

  useLayoutEffect(() => {
    driveMenu.current?.(isOpen);
  }, [isOpen, pathname, morph]);

  useLayoutEffect(() => {
    if (isOpen && panelReady && (document.activeElement === menuButton.current || document.activeElement === document.body)) {
      panelRef.current?.querySelector<HTMLElement>("[data-nav-link]")?.focus({ preventScroll: true });
    }
  }, [isOpen, panelReady]);

  useEffect(() => {
    const shell = shellRef.current;
    if (!isOpen || !shell) return;

    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        menuButton.current?.focus({ preventScroll: true });
        return;
      }
      if (event.key !== "Tab") return;
      const items = Array.from(shell.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), [tabindex="0"]'))
        .filter((item) => !item.closest("[inert]") && item.getClientRects().length && getComputedStyle(item).visibility === "visible");
      const index = items.indexOf(document.activeElement as HTMLElement);
      const boundary = event.shiftKey ? index <= 0 : index === -1 || index === items.length - 1;
      if (items.length && boundary) {
        event.preventDefault();
        items[event.shiftKey ? items.length - 1 : 0].focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [isOpen, closeMenu]);

  return { frameRef, shellRef, panelRef, menuButton, isOpen, isAtTop, panelExpanded, panelReady, closeMenu, navigateFromMenu, toggleMenu };
}
