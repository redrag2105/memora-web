import { useLayoutEffect, type RefObject } from "react";

export function usePresetMediaFit(regionRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const region = regionRef.current;
    const rail = region?.querySelector<HTMLElement>("[data-pdp-media-column]");
    const ticket = region?.querySelector<HTMLElement>("#purchase-your-ring");
    const benefits = region?.querySelector<HTMLElement>("ul[aria-label='Shopping benefits']");
    if (!region || !rail || !ticket || !benefits) return;

    const desktop = window.matchMedia("(min-width: 960px)");
    const breadcrumb = region.querySelector("nav[aria-label='Breadcrumb']");
    let frame = 0;
    const clear = () => {
      region.removeAttribute("data-sticky-fit");
      rail.removeAttribute("data-sticky-fit");
      for (const name of ["--pdp-viewer-height", "--pdp-media-box", "--pdp-benefit-box", "--pdp-ticket-box"]) {
        region.style.removeProperty(name);
      }
    };
    const measure = () => {
      if (!desktop.matches) {
        clear();
        return;
      }

      const stage = rail.querySelector<HTMLElement>("[data-pdp-media-stage]");
      if (!stage || rail.contains(document.fullscreenElement)) return;
      const tokens = getComputedStyle(region);
      const pixels = (name: string) => Number.parseFloat(tokens.getPropertyValue(name));
      const mediaExtra = rail.offsetHeight - stage.offsetHeight;
      const mediaGap = pixels("--pdp-benefits-gap");
      const ticketGap = pixels("--pdp-ticket-gap");
      // Live ticket and caption measurements position the sticky stack. Only its
      // reserved budget participates in viewport fitting.
      const supportHeight = mediaGap + benefits.offsetHeight + ticketGap +
        pixels(ticket.hasAttribute("data-seasonal") ? "--pdp-seasonal-reserve" : "--pdp-ticket-reserve");
      // Read the resolved length. The custom property itself contains calc().
      const dock = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
      const stickyTop = (Number.isFinite(dock) ? dock : 0) + pixels("--pdp-sticky-gap");
      const breadcrumbBottom = breadcrumb ? breadcrumb.getBoundingClientRect().bottom + window.scrollY : 0;
      const usable = document.documentElement.clientHeight - Math.max(stickyTop, breadcrumbBottom)
        - pixels("--pdp-rail-end") - supportHeight;
      if (usable < pixels("--pdp-viewer-min")) {
        clear();
        return;
      }
      const height = Math.min(720, Math.floor(usable));
      const sizes = {
        "--pdp-viewer-height": height,
        "--pdp-media-box": height + mediaExtra,
        "--pdp-benefit-box": benefits.offsetHeight,
        "--pdp-ticket-box": ticket.offsetHeight,
      };
      for (const [name, value] of Object.entries(sizes)) {
        const next = `${value}px`;
        if (region.style.getPropertyValue(name) !== next) region.style.setProperty(name, next);
      }
      region.setAttribute("data-sticky-fit", "");
      rail.setAttribute("data-sticky-fit", "");
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    measure();
    const resize = new ResizeObserver(schedule);
    resize.observe(rail);
    resize.observe(ticket);
    resize.observe(benefits);
    if (breadcrumb) resize.observe(breadcrumb);
    window.addEventListener("resize", schedule);
    document.addEventListener("fullscreenchange", schedule);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("resize", schedule);
      document.removeEventListener("fullscreenchange", schedule);
      clear();
    };
  }, [regionRef]);
}
