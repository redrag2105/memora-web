"use client";

import { Canvas } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { Suspense } from "react";
import { SceneLighting } from "./scene-lighting";
import { applyRingRendererSettings, RING_RENDERER_EXPOSURE } from "./ring-renderer-config";

interface SceneProps {
  children: React.ReactNode;
  className?: string;
}

export function SceneWrapper({
  children,
  className = "pointer-events-none fixed top-0 left-0 -z-10 h-screen w-full",
}: SceneProps) {
  return (
    <div className={className}>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          alpha: true,
        }}
        onCreated={({ gl }) => {
          applyRingRendererSettings(gl, RING_RENDERER_EXPOSURE.hero);
        }}
      >
        <Suspense fallback={null}>
          <PerspectiveCamera makeDefault position={[0, 0, 6.5]} fov={45} />
          <SceneLighting variant="hero" />

          {children}
        </Suspense>
      </Canvas>
    </div>
  );
}

