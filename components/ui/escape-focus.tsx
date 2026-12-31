"use client";

import { useEffect } from "react";

// Escape can restore focus synchronously, in a portal's exit callback or on the
// next frame. Keep the tab stop, but don't paint it as a new keyboard selection.
export function EscapeFocus() {
  useEffect(() => {
    let restored: Element | null = null;
    let restoring = false;
    const events = new AbortController();
    const options = { capture: true, signal: events.signal };
    function mark(element: Element | null) {
      restored?.removeAttribute("data-escape-focus");
      restored = element === document.body ? null : element;
      restored?.setAttribute("data-escape-focus", "still");
    }
    function reset() {
      restoring = false;
      mark(null);
    }
    document.addEventListener("keydown", (event) => {
      if (event.isComposing) return;
      if (event.key !== "Escape") {
        if (!["Shift", "Control", "Alt", "Meta"].includes(event.key)) reset();
        return;
      }
      // Use input modality, not a timeout. A slow portal exit may span several frames.
      restoring = true;
      mark(document.activeElement);
    }, options);
    document.addEventListener("focusin", (event) => {
      if (restoring && event.target instanceof Element) mark(event.target);
    }, options);
    document.addEventListener("pointerdown", reset, options);
    // A stationary pointer can still be over the trigger after a menu closes.
    // Restore hover on movement without turning keyboard outlines back on.
    document.addEventListener("pointermove", (event) => {
      if (restored?.getAttribute("data-escape-focus") === "still" && (event.movementX || event.movementY)) {
        restored.setAttribute("data-escape-focus", "");
      }
    }, options);
    window.addEventListener("pagehide", reset, options);
    window.addEventListener("popstate", reset, options);
    return () => {
      events.abort();
      reset();
    };
  }, []);
  return null;
}
