"use client";

import { Suspense, useRef } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  ContactShadows,
  AdaptiveDpr,
  AdaptiveEvents,
} from "@react-three/drei";
import { gsap, useGSAP, ScrollTrigger } from "@/lib/gsap-setup";
import { RingModel } from "./ring-model";
import { SHOWCASE_RING } from "./ring-3d-config";

export function RingShowcaseViewer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<THREE.Group>(null);

  useGSAP(
    () => {
      if (!modelRef.current || !containerRef.current) return;

      gsap.fromTo(
        modelRef.current.scale,
        { x: 0, y: 0, z: 0 },
        {
          x: 1,
          y: 1,
          z: 1,
          duration: 1.4,
          ease: "back.out(1.7)",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 80%",
            toggleActions: "play none none reverse",
          },
        },
      );

      gsap.fromTo(
        modelRef.current.position,
        { y: -1.5 },
        {
          y: 0,
          duration: 1.1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 80%",
            toggleActions: "play none none reverse",
          },
        },
      );
    },
    { scope: containerRef },
  );

  return (
    <div
      ref={containerRef}
      className="group relative h-162.5 w-full overflow-hidden rounded-[3rem] border border-bioring-ink/5 bg-white shadow-[0_30px_60px_rgba(26,22,20,0.08)]"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,#f8f9fa_0%,#ffffff_100%)]" />

      <div className="absolute top-6 left-6 z-10 flex flex-col gap-1">
        <span className="w-fit rounded-full border border-bioring-gold/25 bg-bioring-gold/10 px-3 py-1 text-[10px] font-bold tracking-widest text-bioring-gold-deep uppercase">
          3D Explorer
        </span>
        <span className="ml-1 text-[10px] font-medium text-bioring-muted/70">
          Gold Band · Waveform Engraving
        </span>
      </div>

      <Canvas
        shadows
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          alpha: true,
        }}
        camera={{
          position: SHOWCASE_RING.camera.position,
          fov: SHOWCASE_RING.camera.fov,
        }}
      >
        <Suspense fallback={null}>
          <AdaptiveDpr pixelated />
          <AdaptiveEvents />
          <group ref={modelRef}>
            <RingModel
              scale={SHOWCASE_RING.meshScale}
              initialRotation={SHOWCASE_RING.initialRotation}
              enableAnimation
              rotationSpeed={SHOWCASE_RING.rotationSpeed}
              floatSpeed={SHOWCASE_RING.floatSpeed}
              floatAmount={SHOWCASE_RING.floatAmount}
              position={SHOWCASE_RING.position}
            />
          </group>
          <OrbitControls
            enableZoom
            minDistance={SHOWCASE_RING.orbit.minDistance}
            maxDistance={SHOWCASE_RING.orbit.maxDistance}
            autoRotate
            autoRotateSpeed={SHOWCASE_RING.orbit.autoRotateSpeed}
            enablePan={false}
            makeDefault
          />
          <Environment preset="studio" blur={0.8} environmentIntensity={0.9} />
          <ContactShadows
            position={[0, -1.1, 0]}
            opacity={0.4}
            scale={8}
            blur={2.5}
            far={4}
          />
        </Suspense>
      </Canvas>

      <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 text-[10px] font-bold tracking-[0.2em] text-bioring-muted/40 uppercase transition-opacity duration-500 group-hover:opacity-0">
        Drag to Rotate • Scroll to Zoom
      </div>
    </div>
  );
}
