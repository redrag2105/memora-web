"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Quaternion, Vector3, type PerspectiveCamera } from "three";
import { projectRingDrag } from "@/lib/ui/ring-arcball";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";

export type RingViewFit = { radius: number; distance: number };

function clampDistance(distance: number, fitted: number) {
  return Math.min(fitted ? fitted * 1.65 : 5, Math.max(fitted ? fitted * 0.67 : 1.1, distance));
}

export function RingPointerControls({ fit, dragging, viewCommand, wheelZoom = true, pageScroll, onInteraction }: {
  fit: RefObject<RingViewFit>;
  dragging?: RefObject<boolean>;
  viewCommand?: { action: string };
  wheelZoom?: boolean;
  pageScroll?: boolean;
  onInteraction?: () => void;
}) {
  const canvas = useThree(({ gl }) => gl.domElement);
  const camera = useThree(({ camera }) => camera) as PerspectiveCamera;
  const invalidate = useThree(({ invalidate }) => invalidate);
  const target = useRef<number>(null);
  const wheelStarted = useRef(false);

  useLayoutEffect(() => {
    if (viewCommand && (viewCommand.action === "reset" || viewCommand.action === "in" || viewCommand.action === "out")) {
      target.current = null;
    }
  }, [viewCommand]);

  useFrame((_, elapsed) => {
    if (target.current === null) return;
    const fitted = fit.current.distance;
    const current = camera.position.length();
    const desired = clampDistance(target.current * (fitted || 1), fitted);
    const remaining = desired - current;
    if (Math.abs(remaining) < desired * 0.001) {
      camera.position.setLength(desired);
      target.current = null;
      return;
    }
    // Cap the first delta after an idle canvas, then damp at the same rate at
    // different refresh rates. Only the active move keeps the canvas rendering.
    const delta = Math.min(elapsed, wheelStarted.current ? 0.1 : 1 / 60);
    wheelStarted.current = true;
    const progress = 1 - Math.exp(-delta / 0.09);
    camera.position.setLength(current + remaining * progress);
    invalidate();
  });

  useEffect(() => {
    const contacts = new Map<number, { x: number; y: number }>();
    const center = { x: 0, y: 0 };
    const before = new Vector3();
    const after = new Vector3();
    const origin = new Vector3();
    const delta = new Quaternion();
    const screen = new Quaternion();
    const basis = new Quaternion();
    let radius = 1;
    let pinch = 0;
    let touchGesture: "pending" | "page" | "ring" = "pending";

    const distanceBetween = () => {
      if (contacts.size !== 2) return 0;
      const [a, b] = contacts.values();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    function zoom(scale: number) {
      const distance = camera.position.length();
      const next = clampDistance(distance * scale, fit.current.distance);
      if (next !== distance) { camera.position.setLength(next); invalidate(); }
    }
    function anchor() {
      const bounds = canvas.getBoundingClientRect();
      center.x = bounds.left + bounds.width / 2;
      center.y = bounds.top + bounds.height / 2;
      const focal = bounds.height / (2 * Math.tan(camera.fov * Math.PI / 360));
      radius = Math.max(32, fit.current.radius * focal / camera.position.length());
      pinch = distanceBetween();
      if (dragging) dragging.current = contacts.size > 0;
    }
    function start(event: PointerEvent) {
      if (event.button !== 0 || contacts.size >= 2 || (contacts.size && event.pointerType !== "touch")) return;
      contacts.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (contacts.size === 2) target.current = null;
      if (pageScroll && event.pointerType === "touch") {
        touchGesture = contacts.size === 2 ? "page" : "pending";
      } else onInteraction?.();
      canvas.setPointerCapture(event.pointerId);
      anchor();
    }
    function move(event: PointerEvent) {
      const previous = contacts.get(event.pointerId);
      if (!previous) return;
      if (pageScroll && event.pointerType === "touch") {
        if (touchGesture === "page") return;
        if (touchGesture === "pending") {
          const x = Math.abs(event.clientX - previous.x);
          const y = Math.abs(event.clientY - previous.y);
          if (Math.max(x, y) < 6) return;
          touchGesture = x > y ? "ring" : "page";
          if (touchGesture === "page") return;
          onInteraction?.();
        }
      }
      contacts.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (contacts.size === 2) {
        const length = distanceBetween();
        if (length > 2 && pinch > 2) zoom(pinch / length);
        pinch = length;
        return;
      }
      projectRingDrag(previous.x - center.x, previous.y - center.y, radius, before);
      projectRingDrag(event.clientX - center.x, event.clientY - center.y, radius, after);
      screen.setFromUnitVectors(after, before);
      delta.copy(camera.quaternion).multiply(screen).multiply(basis.copy(camera.quaternion).invert());
      camera.position.applyQuaternion(delta);
      camera.up.applyQuaternion(delta);
      camera.lookAt(origin);
      invalidate();
    }
    function end(event: PointerEvent) {
      if (contacts.delete(event.pointerId)) anchor();
    }
    function wheel(event: WheelEvent) {
      if (event.deltaY === 0 || (event.deltaX && Math.abs(event.deltaX) > Math.abs(event.deltaY))) return;
      const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1);
      const scale = Math.exp(Math.max(-120, Math.min(120, pixels)) * 0.00125);
      const fitted = fit.current.distance;
      const reference = fitted || 1;
      const current = camera.position.length() / reference;
      const previous = target.current ?? current;
      const continuing = (previous - current) * pixels >= 0;
      const desired = (continuing ? previous : current) * scale;
      // Inline viewers start at their natural size. Hand the wheel back to
      // the page at either limit and leave browser pinch/zoom untouched.
      const next = pageScroll ? Math.min(1, Math.max(.8, desired)) : clampDistance(desired * reference, fitted) / reference;
      if (pageScroll && (!fitted || event.ctrlKey || event.metaKey || event.shiftKey ||
        Math.abs(next - previous) < .0001)) return;
      event.preventDefault();
      if (pageScroll) event.stopPropagation();
      if (prefersReducedMotion()) {
        target.current = null;
        camera.position.setLength(next * reference);
        invalidate();
        return;
      }
      if (target.current === null || !continuing) wheelStarted.current = false;
      target.current = next;
      invalidate();
    }

    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("lostpointercapture", end);
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    if (wheelZoom) canvas.addEventListener("wheel", wheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("lostpointercapture", end);
      canvas.removeEventListener("pointerup", end);
      canvas.removeEventListener("pointercancel", end);
      canvas.removeEventListener("wheel", wheel);
      if (dragging) dragging.current = false;
    };
  }, [camera, canvas, dragging, fit, invalidate, wheelZoom, pageScroll, onInteraction]);

  return null;
}
