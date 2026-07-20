"use client";

import { cn } from "@/lib/utils";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  OrbitControls,
  PerspectiveCamera,
} from "@react-three/drei";
import { RingModel } from "./ring-model";
import type { RingStudioConfig } from "./ring-studio-config";

type RingEditorCanvasProps = {
  config: RingStudioConfig;
  className?: string;
};

function Scene({ config }: { config: RingStudioConfig }) {
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 1.2, 3.8]} fov={42} />
      <OrbitControls
        enablePan={false}
        minDistance={2.4}
        maxDistance={5.5}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 1.55}
        autoRotate={false}
      />

      <ambientLight intensity={0.35} />
      <directionalLight
        position={[4, 6, 4]}
        intensity={1.8}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-3, 2, -2]} intensity={0.45} color="#c9ad7a" />
      <pointLight position={[0, -2, 2]} intensity={0.35} color="#faf7f2" />

      <RingModel config={config} autoRotate={false} />

      <ContactShadows
        position={[0, -1.35, 0]}
        opacity={0.45}
        scale={8}
        blur={2.5}
        far={4}
      />
      <Environment preset="studio" />
    </>
  );
}

export function RingEditorCanvas({ config, className = "" }: RingEditorCanvasProps) {
  return (
    <div className={cn("h-[clamp(320px,52vw,480px)] w-full", className)}>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <Suspense fallback={null}>
          <Scene config={config} />
        </Suspense>
      </Canvas>
    </div>
  );
}
