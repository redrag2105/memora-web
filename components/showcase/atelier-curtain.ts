import { subscribeScroll } from "@/components/landing/lenis-scroll-bridge";

const curtainMedia = "(min-width: 1100px) and (min-height: 750px) and (prefers-reduced-motion: no-preference)";
const focusable = "a[href], button, input, select, textarea, [tabindex]";

/**
 * CSS owns the reveal. This keeps covered controls out of the tab order and pauses frame
 * scheduling for automatic rotation once the opaque page covers the entire sculpture.
 */
export function observeAtelierCurtain(
  atelier: HTMLElement, room: HTMLElement, sculpture: HTMLElement, onSculptureExposed: (exposed: boolean) => void,
) {
  const incoming = atelier.nextElementSibling;
  if (!(incoming instanceof HTMLElement) || incoming.id !== "memory") return;

  const media = matchMedia(curtainMedia);
  const title = incoming.querySelector<HTMLElement>("[data-memory-heading] h2");
  let blocked = new Set<HTMLElement>();
  let exposed = true;
  let frame = 0;
  let unsubscribe: (() => void) | undefined;

  const updateExposed = (next: boolean) => {
    if (exposed === next) return;
    exposed = next;
    onSculptureExposed(next);
  };

  const clear = () => {
    for (const control of blocked) control.inert = false;
    blocked.clear();
    updateExposed(true);
  };

  const update = () => {
    const edge = incoming.getBoundingClientRect().top;
    const roomBottom = room.getBoundingClientRect().bottom;
    if (!media.matches || !atelier.hasAttribute("data-room-fits") || roomBottom <= 0 || edge >= roomBottom) {
      clear();
      return;
    }

    const covered = new Set<HTMLElement>();
    for (const control of room.querySelectorAll<HTMLElement>(focusable)) {
      if (control.inert && !blocked.has(control)) continue;
      const bounds = control.getBoundingClientRect();
      if (bounds.height && bounds.top + bounds.height / 2 >= edge) covered.add(control);
    }
    const sculptureExposed = sculpture.getBoundingClientRect().top < edge;
    const active = document.activeElement;
    if (active instanceof HTMLElement && covered.has(active)) {
      const titleBounds = title?.getBoundingClientRect();
      const titleVisible = titleBounds && titleBounds.top >= 0 && titleBounds.bottom <= window.innerHeight;
      (titleVisible ? title : atelier)?.focus({ preventScroll: true });
    }
    for (const control of blocked) if (!covered.has(control)) control.inert = false;
    for (const control of covered) if (!blocked.has(control)) control.inert = true;
    blocked = covered;
    updateExposed(sculptureExposed);
  };

  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  };
  const beforeTab = (event: KeyboardEvent) => {
    if (event.key === "Tab" && unsubscribe) update();
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    unsubscribe?.();
    unsubscribe = undefined;
    clear();
  };
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && media.matches) unsubscribe ??= subscribeScroll(schedule);
    else stop();
  });
  const syncMedia = () => {
    observer.disconnect();
    stop();
    if (media.matches) observer.observe(incoming);
  };

  syncMedia();
  media.addEventListener("change", syncMedia);
  document.addEventListener("keydown", beforeTab, true);
  window.addEventListener("resize", schedule, { passive: true });
  return () => {
    observer.disconnect();
    stop();
    media.removeEventListener("change", syncMedia);
    document.removeEventListener("keydown", beforeTab, true);
    window.removeEventListener("resize", schedule);
  };
}
