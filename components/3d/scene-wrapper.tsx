"use client";

import { Canvas } from "@react-three/fiber";
import { Environment, PerspectiveCamera } from "@react-three/drei";
import { Suspense } from "react";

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
      >
        <Suspense fallback={null}>
          <PerspectiveCamera makeDefault position={[0, 0, 6.5]} fov={45} />

          <ambientLight intensity={0.55} />
          <directionalLight
            position={[8, 10, 6]}
            intensity={1.4}
            castShadow
          />
          <pointLight position={[-6, 4, 4]} intensity={35} color="#c9a962" />
          <pointLight position={[6, -2, 2]} intensity={20} color="#ffffff" />
          <Environment preset="studio" environmentIntensity={0.85} />

          {children}
        </Suspense>
      </Canvas>
    </div>
  );
}
