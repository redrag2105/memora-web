"use client";

import { useRef, useEffect, useCallback } from "react";
import gsap from "gsap";

interface MousePosition {
  x: number;
  y: number;
}

/**
 * High-performance mouse parallax hook using GSAP quickSetter
 * Returns normalized mouse position (-1 to 1) for use in useFrame
 */
export function useMouseParallax() {
  const mouseRef = useRef<MousePosition>({ x: 0, y: 0 });
  const targetRef = useRef<MousePosition>({ x: 0, y: 0 });

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Use quickSetter for optimal performance
    const setX = gsap.quickSetter(mouseRef.current, "x") as (v: number) => void;
    const setY = gsap.quickSetter(mouseRef.current, "y") as (v: number) => void;

    const handleMouseMove = (e: MouseEvent) => {
      // Normalize to -1 to 1 range
      targetRef.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      targetRef.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    // Smooth interpolation using GSAP ticker for 60fps updates
    const tickerCallback = () => {
      // Lerp towards target
      const newX =
        mouseRef.current.x + (targetRef.current.x - mouseRef.current.x) * 0.08;
      const newY =
        mouseRef.current.y + (targetRef.current.y - mouseRef.current.y) * 0.08;
      setX(newX);
      setY(newY);
    };

    gsap.ticker.add(tickerCallback);
    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    return () => {
      gsap.ticker.remove(tickerCallback);
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);

  const getMousePosition = useCallback(() => mouseRef.current, []);

  return { mousePosition: mouseRef.current, getMousePosition };
}
