"use client";

import { useRef, useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CustomEase } from "gsap/CustomEase";
import * as THREE from "three";

// Register GSAP plugins
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, CustomEase);

  // Buttery smooth eases
  CustomEase.create("smoothCamera", "M0,0 C0.4,0 0.2,1 1,1");
  CustomEase.create("hop", "M0,0 C0.1,0.4 0.2,1 1,1");
}

// Product positions along a gentle curve - closer together
export const PRODUCT_POSITIONS = [
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(3, 0.5, -14),
  new THREE.Vector3(-3, 1, -28),
  new THREE.Vector3(2, 0.5, -42),
];

// Camera waypoints - smoother path
const CAMERA_WAYPOINTS = [
  { pos: [0, 1, 10], look: [0, 0, 0] },
  { pos: [2, 1.5, 4], look: [0, 0, 0] },
  { pos: [5, 1.5, -6], look: [3, 0.5, -14] },
  { pos: [5, 1, -10], look: [3, 0.5, -14] },
  { pos: [0, 2, -18], look: [-3, 1, -28] },
  { pos: [-1, 1.5, -24], look: [-3, 1, -28] },
  { pos: [0, 2, -32], look: [2, 0.5, -42] },
  { pos: [4, 1.5, -38], look: [2, 0.5, -42] },
];

export interface AnimationState {
  cameraPosition: THREE.Vector3;
  cameraLookAt: THREE.Vector3;
  activeIndex: number;
  scrollProgress: number;
  productStates: {
    opacity: number;
    scale: number;
    rotationY: number;
  }[];
}

interface UseImmersiveAnimationsOptions {
  productCount: number;
}

export function useImmersiveAnimations({
  productCount,
}: UseImmersiveAnimationsOptions) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Use refs for animation state to avoid re-renders causing jank
  const animationStateRef = useRef<AnimationState>({
    cameraPosition: new THREE.Vector3(0, 1, 10),
    cameraLookAt: new THREE.Vector3(0, 0, 0),
    activeIndex: 0,
    scrollProgress: 0,
    productStates: Array(productCount)
      .fill(null)
      .map((_, i) => ({
        opacity: i === 0 ? 1 : 0,
        scale: i === 0 ? 1 : 0.85,
        rotationY: 0,
      })),
  });

  useLayoutEffect(() => {
    if (!containerRef.current || typeof window === "undefined") return;

    const ctx = gsap.context(() => {
      // Smootherstep function for ultra-smooth interpolation
      const smootherstep = (t: number): number => {
        return t * t * t * (t * (t * 6 - 15) + 10);
      };

      ScrollTrigger.create({
        trigger: containerRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.5, // Lower = more responsive, higher = smoother
        onUpdate: (self) => {
          const progress = self.progress;
          const state = animationStateRef.current;

          state.scrollProgress = progress;

          // Calculate camera path position
          const totalWaypoints = CAMERA_WAYPOINTS.length;
          const waypointProgress = progress * (totalWaypoints - 1);
          const waypointIndex = Math.floor(waypointProgress);
          const waypointFraction = waypointProgress - waypointIndex;
          const safeIndex = Math.min(waypointIndex, totalWaypoints - 2);

          // Apply smootherstep for buttery camera movement
          const smoothFraction = smootherstep(waypointFraction);

          const startWP = CAMERA_WAYPOINTS[safeIndex];
          const endWP = CAMERA_WAYPOINTS[safeIndex + 1];

          // Interpolate camera position
          state.cameraPosition.set(
            startWP.pos[0] + (endWP.pos[0] - startWP.pos[0]) * smoothFraction,
            startWP.pos[1] + (endWP.pos[1] - startWP.pos[1]) * smoothFraction,
            startWP.pos[2] + (endWP.pos[2] - startWP.pos[2]) * smoothFraction,
          );

          // Interpolate look-at
          state.cameraLookAt.set(
            startWP.look[0] +
              (endWP.look[0] - startWP.look[0]) * smoothFraction,
            startWP.look[1] +
              (endWP.look[1] - startWP.look[1]) * smoothFraction,
            startWP.look[2] +
              (endWP.look[2] - startWP.look[2]) * smoothFraction,
          );

          // Calculate active product index
          const productProgress = progress * productCount;
          state.activeIndex = Math.min(
            Math.floor(productProgress),
            productCount - 1,
          );

          // Update product states with smooth transitions
          for (let i = 0; i < productCount; i++) {
            const productCenter = (i + 0.5) / productCount;
            const distance = Math.abs(progress - productCenter);

            // Smooth opacity - wider visibility window
            const opacityDistance = distance * productCount;
            const targetOpacity = Math.max(0, 1 - opacityDistance * 0.65);

            // Smooth scale
            const isActive = i === state.activeIndex;
            const targetScale = isActive ? 1.05 : 0.85 + targetOpacity * 0.1;

            // Smooth rotation
            const targetRotationY =
              progress * Math.PI * 2.5 * (isActive ? 1 : 0.25);

            state.productStates[i] = {
              opacity: targetOpacity,
              scale: targetScale,
              rotationY: targetRotationY,
            };
          }
        },
      });
    }, containerRef);

    return () => ctx.revert();
  }, [productCount]);

  return { containerRef, animationStateRef };
}
