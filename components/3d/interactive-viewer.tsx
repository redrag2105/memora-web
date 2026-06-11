"use client";

import React, { Suspense, useRef } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  ContactShadows,
  AdaptiveDpr,
  AdaptiveEvents,
} from "@react-three/drei";
import { CustomModel } from "./custom-model";
import { gsap, useGSAP, ScrollTrigger } from "@/lib/gsap-setup";

interface InteractiveViewerProps {
  modelPath: string;
  scale?: number;
  initialRotation?: [number, number, number];
}

export function InteractiveViewer({
  modelPath,
  scale = 40,
  initialRotation = [0, 0, 0],
}: InteractiveViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<THREE.Group>(null);

  useGSAP(
    () => {
      if (!modelRef.current) return;

      // Entrance animation
      gsap.fromTo(
        modelRef.current.scale,
        { x: 0, y: 0, z: 0 },
        {
          x: 1,
          y: 1,
          z: 1,
          duration: 1.5,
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
        { y: -2 },
        {
          y: 0,
          duration: 1.2,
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
      className="group relative h-162.5 w-full overflow-hidden rounded-[3rem] border border-ink/5 bg-white shadow-[0_30px_60px_rgba(0,0,0,0.08)]"
    >
      {/* Background soft radial glow to add depth to white */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#f8f9fa_0%,#ffffff_100%)]" />

      {/* Overlay info */}
      <div className="absolute top-6 left-6 z-10 flex flex-col gap-1">
        <span className="w-fit rounded-full border border-[#4a795f]/20 bg-[#4a795f]/10 px-3 py-1 text-[10px] font-bold tracking-widest text-[#4a795f] uppercase">
          3D Explorer
        </span>
        <span className="ml-1 text-[10px] font-medium text-ink/40">
          ESP32-S3 Architecture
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
        camera={{ position: [0, 0, 5], fov: 45 }}
      >
        <Suspense fallback={null}>
          <AdaptiveDpr pixelated />
          <AdaptiveEvents />
          <group ref={modelRef}>
            <CustomModel
              modelPath={modelPath}
              scale={scale}
              initialRotation={initialRotation}
              enableAnimation={true}
              rotationSpeed={0.1}
              floatSpeed={1}
              floatAmount={0.05}
              position={[0, 0, 0]}
            />
          </group>
          <OrbitControls
            enableZoom={true}
            minDistance={2}
            maxDistance={8}
            autoRotate={true}
            autoRotateSpeed={0.5}
            makeDefault
          />

          {/* Studio lighting that creates clean definitions on white */}
          <Environment preset="studio" blur={0.8} environmentIntensity={0.8} />
          <ContactShadows
            position={[0, -1.2, 0]}
            opacity={0.35}
            scale={12}
            blur={2.5}
            far={4.5}
          />
        </Suspense>
      </Canvas>

      <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 text-[10px] font-bold tracking-[0.2em] text-ink/20 uppercase transition-opacity duration-500 group-hover:opacity-0">
        Drag to Rotate • Scroll to Zoom
      </div>
    </div>
  );
}
