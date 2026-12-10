import type Lenis from "lenis";

let lenisInstance: Lenis | null = null;
const scrollListeners = new Set<(scroll: number) => void>();
let lenisScrollHandler: ((payload: { scroll: number }) => void) | null = null;

function notifyScroll(scroll: number) {
  scrollListeners.forEach((listener) => listener(scroll));
}

function bindLenisScroll(instance: Lenis) {
  if (lenisInstance && lenisScrollHandler) {
    lenisInstance.off("scroll", lenisScrollHandler);
  }

  lenisScrollHandler = ({ scroll }) => notifyScroll(scroll);
  instance.on("scroll", lenisScrollHandler);
  notifyScroll(instance.scroll);
}

export function registerLenis(instance: Lenis | null) {
  if (lenisInstance && lenisScrollHandler) {
    lenisInstance.off("scroll", lenisScrollHandler);
    lenisScrollHandler = null;
  }

  lenisInstance = instance;

  if (instance) {
    if (document.body.classList.contains("memora-scroll-locked")) {
      instance.stop();
    }
    bindLenisScroll(instance);
  }
}

/** Lenis-aware scroll position; falls back to window when Lenis is absent. */
export function subscribeScroll(
  onScroll: (scroll: number) => void,
): () => void {
  scrollListeners.add(onScroll);

  if (lenisInstance) {
    onScroll(lenisInstance.scroll);
  } else {
    onScroll(window.scrollY);
  }

  const onWindowScroll = () => {
    if (!lenisInstance) {
      onScroll(window.scrollY);
    }
  };

  window.addEventListener("scroll", onWindowScroll, { passive: true });

  return () => {
    scrollListeners.delete(onScroll);
    window.removeEventListener("scroll", onWindowScroll);
  };
}

export function scrollToElement(selector: string, offset = 96) {
  const target = document.querySelector(selector);
  if (!target) return;

  const y = target.getBoundingClientRect().top + window.scrollY - offset;

  if (lenisInstance) {
    lenisInstance.scrollTo(y, {
      duration: 1.35,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });
    return;
  }

  window.scrollTo({ top: y, behavior: "smooth" });
}

export function scrollToPageTop() {
  if (!lenisInstance) {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    return;
  }
  lenisInstance.resize();
  lenisInstance.scrollTo(0, { immediate: true, force: true });
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

export function stopLenis() {
  lenisInstance?.stop();
}

export function startLenis() {
  lenisInstance?.start();
}
