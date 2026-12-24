import { useLayoutEffect, type RefObject } from "react";

export function usePresetMediaFit(railRef: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    const desktop = window.matchMedia("(min-width: 960px)");
    const navbar = document.querySelector("[data-storefront-navbar]");
    const viewport = window.visualViewport;
    let frame = 0;

    const measure = () => {
      const dock = Number.parseFloat(getComputedStyle(rail).top) || 0;
      const top = Math.max(dock, navbar?.getBoundingClientRect().bottom ?? 0);
      const available = (viewport?.height ?? document.documentElement.clientHeight) - top - 12;
      // Keep the complete rail in document flow whenever the viewport cannot contain it.
      rail.toggleAttribute("data-sticky-fit",
        desktop.matches && !document.fullscreenElement && (viewport?.scale ?? 1) <= 1 &&
        rail.getBoundingClientRect().height <= available);
    };

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }

    measure();
    const resize = new ResizeObserver(schedule);
    resize.observe(rail);
    if (navbar) resize.observe(navbar);
    desktop.addEventListener("change", schedule);
    window.addEventListener("resize", schedule);
    viewport?.addEventListener("resize", schedule);
    document.addEventListener("fullscreenchange", schedule);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      desktop.removeEventListener("change", schedule);
      window.removeEventListener("resize", schedule);
      viewport?.removeEventListener("resize", schedule);
      document.removeEventListener("fullscreenchange", schedule);
      rail.removeAttribute("data-sticky-fit");
    };
  }, [railRef]);
}
