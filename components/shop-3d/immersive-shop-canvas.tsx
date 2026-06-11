"use client";

import React, { useRef, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Stars, PerspectiveCamera } from "@react-three/drei";
import { Suspense } from "react";
import * as THREE from "three";
import { OrchidKitModel, type OrchidKitModelRef } from "./orchid-kit-model";
import {
  PRODUCT_POSITIONS,
  type AnimationState,
} from "./use-immersive-animations";
import { products } from "../shop/product-data";

interface CameraRigProps {
  animationStateRef: React.RefObject<AnimationState>;
}

function CameraRig({ animationStateRef }: CameraRigProps) {
  const { camera } = useThree();
  const smoothedPosition = useRef(new THREE.Vector3(0, 1, 10));
  const smoothedLookAt = useRef(new THREE.Vector3(0, 0, 0));
  const currentLookAt = useRef(new THREE.Vector3(0, 0, 0));

  useFrame((_, delta) => {
    if (!animationStateRef.current) return;

    const { cameraPosition, cameraLookAt } = animationStateRef.current;

    // Ultra-smooth lerp with damping - key for buttery transitions
    const lerpFactor = 1 - Math.pow(0.001, delta); // Frame-rate independent smoothing

    smoothedPosition.current.lerp(cameraPosition, lerpFactor);
    smoothedLookAt.current.lerp(cameraLookAt, lerpFactor);

    // Apply smoothed values
    camera.position.copy(smoothedPosition.current);
    currentLookAt.current.lerp(smoothedLookAt.current, lerpFactor);
    camera.lookAt(currentLookAt.current);
  });

  return null;
}

interface SceneContentProps {
  animationStateRef: React.RefObject<AnimationState>;
  mousePosition: { x: number; y: number };
}

function SceneContent({ animationStateRef, mousePosition }: SceneContentProps) {
  const modelRefs = useRef<(OrchidKitModelRef | null)[]>([]);
  const displayProducts = useMemo(() => products.slice(0, 4), []);

  // Smoothed values for products
  const smoothedStates = useRef(
    displayProducts.map((_, i) => ({
      opacity: i === 0 ? 1 : 0,
      scale: i === 0 ? 1 : 0.85,
      rotationY: 0,
    })),
  );

  useFrame((_, delta) => {
    if (!animationStateRef.current) return;

    const { activeIndex, productStates } = animationStateRef.current;
    const lerpFactor = 1 - Math.pow(0.005, delta); // Smooth interpolation

    // Update mouse parallax on active model
    const activeRef = modelRefs.current[activeIndex];
    if (activeRef) {
      activeRef.setTargetRotation(mousePosition.y, mousePosition.x);
    }

    // Smooth all product states
    for (let i = 0; i < displayProducts.length; i++) {
      const target = productStates[i];
      const current = smoothedStates.current[i];

      if (target) {
        current.opacity += (target.opacity - current.opacity) * lerpFactor;
        current.scale += (target.scale - current.scale) * lerpFactor;
        current.rotationY +=
          (target.rotationY - current.rotationY) * lerpFactor;
      }
    }
  });

  return (
    <>
      {/* Camera Controller */}
      <CameraRig animationStateRef={animationStateRef} />

      {/* Ambient lighting */}
      <ambientLight intensity={0.25} />
      <fog attach="fog" args={["#050508", 8, 55]} />

      {/* Dramatic studio lighting */}
      <spotLight
        position={[15, 25, 15]}
        angle={0.35}
        penumbra={1}
        intensity={600}
        color="#c9a0dc"
        castShadow
      />
      <spotLight
        position={[-12, 18, -8]}
        angle={0.3}
        penumbra={0.9}
        intensity={400}
        color="#87ceeb"
      />
      <spotLight
        position={[0, -10, 20]}
        angle={0.4}
        penumbra={0.8}
        intensity={200}
        color="#ffb6c1"
      />

      {/* Background stars */}
      <Stars
        radius={80}
        depth={40}
        count={2000}
        factor={3}
        saturation={0}
        fade
        speed={0.3}
      />

      {/* Product Models - using smoothed states */}
      {displayProducts.map((product, index) => (
        <SmoothOrchidKit
          key={product.id}
          ref={(el) => {
            modelRefs.current[index] = el;
          }}
          productId={product.id}
          position={PRODUCT_POSITIONS[index]}
          smoothedStates={smoothedStates}
          index={index}
          animationStateRef={animationStateRef}
        />
      ))}

      {/* Environment */}
      <Environment preset="night" />
    </>
  );
}

// Wrapper component that reads from smoothed ref
interface SmoothOrchidKitProps {
  productId: string;
  position: THREE.Vector3;
  smoothedStates: React.RefObject<
    { opacity: number; scale: number; rotationY: number }[]
  >;
  index: number;
  animationStateRef: React.RefObject<AnimationState>;
}

const SmoothOrchidKit = React.forwardRef<
  OrchidKitModelRef,
  SmoothOrchidKitProps
>(({ productId, position, smoothedStates, index, animationStateRef }, ref) => {
  const groupRef = useRef<THREE.Group>(null);

  // Read from refs in useFrame for smooth updates without re-renders
  useFrame(() => {
    if (!groupRef.current || !smoothedStates.current) return;

    const state = smoothedStates.current[index];
    if (state) {
      groupRef.current.scale.setScalar(state.scale);
    }
  });

  return (
    <OrchidKitModel
      ref={ref}
      productId={productId}
      position={position}
      isActive={animationStateRef.current?.activeIndex === index}
      opacity={smoothedStates.current?.[index]?.opacity ?? 0}
      scale={1} // Scale handled in useFrame above
      rotationY={smoothedStates.current?.[index]?.rotationY ?? 0}
      smoothedStatesRef={smoothedStates}
      stateIndex={index}
    />
  );
});

SmoothOrchidKit.displayName = "SmoothOrchidKit";

interface ImmersiveShopCanvasProps {
  animationStateRef: React.RefObject<AnimationState>;
  mousePosition: { x: number; y: number };
}

export function ImmersiveShopCanvas({
  animationStateRef,
  mousePosition,
}: ImmersiveShopCanvasProps) {
  return (
    <div className="fixed inset-0 z-0">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          stencil: false,
          depth: true,
        }}
        frameloop="always"
      >
        <Suspense fallback={null}>
          <PerspectiveCamera
            makeDefault
            position={[0, 1, 10]}
            fov={55}
            near={0.1}
            far={100}
          />
          <SceneContent
            animationStateRef={animationStateRef}
            mousePosition={mousePosition}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
