"use client";

import { cn } from "@/lib/utils";

import { Suspense, useRef, type MutableRefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  OrbitControls,
  PerspectiveCamera,
} from "@react-three/drei";
import * as THREE from "three";
import { RingModel } from "./ring-model";
import type { RingStudioConfig } from "./ring-studio-config";

/** Animated ring framing — driven by GSAP, applied each frame. */
export type RingMotion = {
  scale: number;
  y: number;
};

type RingEditorCanvasProps = {
  config: RingStudioConfig;
  className?: string;
  motionRef?: MutableRefObject<RingMotion>;
};

function RingMotionRig({
  motionRef,
  groupRef,
}: {
  motionRef: MutableRefObject<RingMotion>;
  groupRef: MutableRefObject<THREE.Group | null>;
}) {
  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const { scale, y } = motionRef.current;
    group.scale.setScalar(scale);
    group.position.y = y;
  });

  return null;
}

function Scene({
  config,
  motionRef,
}: {
  config: RingStudioConfig;
  motionRef: MutableRefObject<RingMotion>;
}) {
  const groupRef = useRef<THREE.Group | null>(null);

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 1.15, 3.8]} fov={42} />
      <OrbitControls
        enablePan={false}
        minDistance={2.2}
        maxDistance={5.5}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 1.55}
        autoRotate={false}
      />
      <RingMotionRig motionRef={motionRef} groupRef={groupRef} />

      <ambientLight intensity={0.35} />
      <directionalLight
        position={[4, 6, 4]}
        intensity={1.8}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-3, 2, -2]} intensity={0.45} color="#c9ad7a" />
      <pointLight position={[0, -2, 2]} intensity={0.35} color="#faf7f2" />

      <group ref={groupRef}>
        <RingModel config={config} autoRotate={false} />
      </group>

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

const defaultMotion: MutableRefObject<RingMotion> = {
  current: { scale: 1.12, y: 0 },
};

export function RingEditorCanvas({
  config,
  className = "",
  motionRef = defaultMotion,
}: RingEditorCanvasProps) {
  return (
    <div className={cn("h-full min-h-0 w-full", className)}>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        className="h-full! w-full!"
      >
        <Suspense fallback={null}>
          <Scene config={config} motionRef={motionRef} />
        </Suspense>
      </Canvas>
    </div>
  );
}
