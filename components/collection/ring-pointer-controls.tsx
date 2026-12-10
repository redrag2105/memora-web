"use client";

import { useEffect, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { Quaternion, Vector3, type PerspectiveCamera } from "three";
import { projectRingDrag } from "@/lib/ui/ring-arcball";

export type RingViewFit = { radius: number; distance: number };

export function RingPointerControls({ fit, dragging }: {
  fit: RefObject<RingViewFit>;
  dragging?: RefObject<boolean>;
}) {
  const canvas = useThree(({ gl }) => gl.domElement);
  const camera = useThree(({ camera }) => camera) as PerspectiveCamera;
  const invalidate = useThree(({ invalidate }) => invalidate);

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

    const distanceBetween = () => {
      if (contacts.size !== 2) return 0;
      const [a, b] = contacts.values();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    function zoom(scale: number) {
      const fitted = fit.current.distance;
      const distance = camera.position.length();
      const next = Math.min(fitted ? fitted * 1.65 : 5, Math.max(fitted ? fitted * 0.67 : 1.1, distance * scale));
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
      canvas.setPointerCapture(event.pointerId);
      anchor();
    }
    function move(event: PointerEvent) {
      const previous = contacts.get(event.pointerId);
      if (!previous) return;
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
      event.preventDefault();
      const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1);
      zoom(Math.exp(Math.max(-120, Math.min(120, pixels)) * 0.0018));
    }

    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("lostpointercapture", end);
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("lostpointercapture", end);
      canvas.removeEventListener("pointerup", end);
      canvas.removeEventListener("pointercancel", end);
      canvas.removeEventListener("wheel", wheel);
      if (dragging) dragging.current = false;
    };
  }, [camera, canvas, dragging, fit, invalidate]);

  return null;
}
