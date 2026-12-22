import type Lenis from "lenis";

let lenisInstance: Lenis | null = null;
let pauseCount = 0;
const scrollListeners = new Set<(scroll: number) => void>();
let lenisScrollHandler: ((payload: { scroll: number }) => void) | null = null;
let cancelNavigation: (() => void) | undefined;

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
  cancelNavigation?.();
  if (lenisInstance && lenisScrollHandler) {
    lenisInstance.off("scroll", lenisScrollHandler);
    lenisScrollHandler = null;
  }

  lenisInstance = instance;

  if (instance) {
    if (pauseCount) instance.stop();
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

  scrollToUserPosition(target.getBoundingClientRect().top + window.scrollY - offset);
}

const scrollKeys = new Set(["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "]);

export function scrollToUserPosition(top: number, onComplete?: () => void,
  { duration = .52, easing = (t: number) => 1 - (1 - t) ** 3, onCancel }: {
    duration?: number;
    easing?: (progress: number) => number;
    onCancel?: () => void;
  } = {}) {
  cancelNavigation?.();
  const instance = lenisInstance;
  if (pauseCount || instance?.isStopped) {
    onCancel?.();
    return;
  }
  if (!instance) {
    window.scrollTo({ top, behavior: "instant" });
    onComplete?.();
    return;
  }

  const input = new AbortController();
  const options = { signal: input.signal, capture: true, passive: true };
  function clear() {
    input.abort();
    if (cancelNavigation === cancel) cancelNavigation = undefined;
  }
  function cancel() {
    if (input.signal.aborted) return;
    clear();
    if (instance && !instance.isStopped) {
      instance.stop();
      instance.start();
    }
    onCancel?.();
  }
  cancelNavigation = cancel;
  window.addEventListener("wheel", cancel, options);
  window.addEventListener("pointerdown", cancel, options);
  window.addEventListener("popstate", cancel, options);
  window.addEventListener("keydown", (event) => {
    if (scrollKeys.has(event.key) || event.key === "Tab" || event.key === "Escape") cancel();
  }, options);
  instance.scrollTo(top, {
    duration,
    easing,
    onComplete: () => {
      if (input.signal.aborted) return;
      clear();
      onComplete?.();
    },
  });
  return cancel;
}

export function scrollToPageTop() {
  cancelNavigation?.();
  if (!lenisInstance) {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    return;
  }
  lenisInstance.resize();
  lenisInstance.scrollTo(0, { immediate: true, force: true });
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

export function restorePageScroll(top: number) {
  cancelNavigation?.();
  lenisInstance?.resize();
  lenisInstance?.scrollTo(top, { immediate: true, force: true });
  window.scrollTo({ top, behavior: "instant" });
}

export function stopPageScrollMotion() {
  cancelNavigation?.();
  lenisInstance?.scrollTo(window.scrollY, { immediate: true, force: true });
}

export function acquireScrollPause() {
  if (++pauseCount === 1) {
    cancelNavigation?.();
    lenisInstance?.stop();
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--pauseCount === 0) lenisInstance?.start();
  };
}
