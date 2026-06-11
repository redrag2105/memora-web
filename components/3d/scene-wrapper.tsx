"use client";

import { Canvas } from "@react-three/fiber";
import { Environment, PerspectiveCamera } from "@react-three/drei";
import { Suspense } from "react";

interface SceneProps {
  children: React.ReactNode;
}

export function SceneWrapper({ children }: SceneProps) {
  return (
    <div className="pointer-events-none fixed top-0 left-0 -z-10 h-screen w-full">
      <Canvas shadows dpr={[1, 2]} gl={{ antialias: true }}>
        <Suspense fallback={null}>
          <PerspectiveCamera makeDefault position={[0, 0, 5]} fov={50} />

          {/* Studio Lighting */}
          <ambientLight intensity={0.5} />
          <spotLight
            position={[10, 10, 10]}
            angle={0.15}
            penumbra={1}
            intensity={500}
            castShadow
          />
          <Environment preset="city" />

          {children}
        </Suspense>
      </Canvas>
    </div>
  );
}
