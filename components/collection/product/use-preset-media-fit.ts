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
      const supportHeight = mediaExtra + mediaGap + benefits.offsetHeight + ticketGap + ticket.offsetHeight;
      const stickyTop = pixels("--pdp-nav-dock") + pixels("--pdp-sticky-gap");
      const breadcrumbBottom = breadcrumb ? breadcrumb.getBoundingClientRect().bottom + window.scrollY : 0;
      const usable = document.documentElement.clientHeight - Math.max(stickyTop, breadcrumbBottom)
        - pixels("--pdp-rail-end") - supportHeight;
      if (usable < pixels("--pdp-viewer-min")) {
        clear();
        return;
      }
      const height = Math.min(720, Math.floor(usable));
      region.style.setProperty("--pdp-viewer-height", `${height}px`);
      region.style.setProperty("--pdp-media-box", `${height + mediaExtra}px`);
      region.style.setProperty("--pdp-benefit-box", `${benefits.offsetHeight}px`);
      region.style.setProperty("--pdp-ticket-box", `${ticket.offsetHeight}px`);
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
