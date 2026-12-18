import { useLayoutEffect, type RefObject } from "react";

export function usePresetMediaFit(railRef: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    const desktop = window.matchMedia("(min-width: 960px)");
    const breadcrumb = rail.parentElement?.querySelector("nav[aria-label='Breadcrumb']");
    let frame = 0;
    const measure = () => {
      if (!desktop.matches) {
        rail.removeAttribute("data-sticky-fit");
        rail.style.removeProperty("--pdp-viewer-height");
        return;
      }

      const stage = rail.querySelector<HTMLElement>("[data-pdp-media-stage]");
      if (!stage || rail.contains(document.fullscreenElement)) return;
      const tokens = getComputedStyle(rail);
      const pixels = (name: string) => Number.parseFloat(tokens.getPropertyValue(name));
      const supportHeight = rail.offsetHeight - stage.offsetHeight;
      const stickyTop = pixels("--pdp-nav-dock") + pixels("--pdp-sticky-gap");
      const breadcrumbBottom = breadcrumb ? breadcrumb.getBoundingClientRect().bottom + window.scrollY : 0;
      const usable = document.documentElement.clientHeight - Math.max(stickyTop, breadcrumbBottom)
        - pixels("--pdp-rail-end") - supportHeight;
      const fits = usable >= pixels("--pdp-viewer-min");
      rail.toggleAttribute("data-sticky-fit", fits);
      if (fits) rail.style.setProperty("--pdp-viewer-height", `${Math.floor(usable)}px`);
      else rail.style.removeProperty("--pdp-viewer-height");
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    measure();
    const resize = new ResizeObserver(schedule);
    resize.observe(rail);
    if (breadcrumb) resize.observe(breadcrumb);
    window.addEventListener("resize", schedule);
    document.addEventListener("fullscreenchange", schedule);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("resize", schedule);
      document.removeEventListener("fullscreenchange", schedule);
    };
  }, [railRef]);
}
