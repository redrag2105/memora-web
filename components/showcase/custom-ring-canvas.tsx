"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { PerspectiveCamera, OrbitControls, Html } from "@react-three/drei";
import { RingModel } from "@/components/3d/ring-model";
import { applyRingRendererSettings, RING_RENDERER_EXPOSURE } from "@/components/3d/ring-renderer-config";
import { HERO_RING } from "@/components/3d/ring-3d-config";
import { SceneLighting } from "@/components/3d/scene-lighting";

interface CustomRingCanvasProps {
  bandScale: number;
}

function CustomRingScene({ bandScale }: CustomRingCanvasProps) {
  return (
    <RingModel
      scale={3.25}
      enableAnimation
      rotationSpeed={0}
      floatSpeed={0.7}
      floatAmount={0.05}
      initialRotation={HERO_RING.initialRotation}
      bandScale={bandScale}
      preview
    />
  );
}

export function CustomRingCanvas({ bandScale }: CustomRingCanvasProps) {
  return (
    <Canvas
      dpr={[1, 1.25]}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        alpha: true,
      }}
      onCreated={({ gl }) => {
        applyRingRendererSettings(gl, RING_RENDERER_EXPOSURE.design);
      }}
      className="h-full w-full touch-none"
    >
      <Suspense
        fallback={
          <Html center>
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-ring-accent/30 border-t-ring-accent" />
          </Html>
        }
      >
        <PerspectiveCamera makeDefault position={[0, 0.14, 5.75]} fov={38} />
        <SceneLighting variant="showcase" />
        <CustomRingScene bandScale={bandScale} />
        <OrbitControls
          makeDefault
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.85}
          zoomSpeed={0.9}
          minDistance={3}
          maxDistance={8.5}
          minPolarAngle={0.08}
          maxPolarAngle={Math.PI - 0.08}
          target={[0, 0, 0]}
        />
      </Suspense>
    </Canvas>
  );
}
