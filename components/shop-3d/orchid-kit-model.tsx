"use client";

import { useRef, useMemo, forwardRef, useImperativeHandle } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, MeshTransmissionMaterial } from "@react-three/drei";
import * as THREE from "three";

// Product color configurations
const PRODUCT_CONFIGS: Record<
  string,
  {
    main: string;
    accent: string;
    emissive: string;
    shape: "box" | "cylinder" | "organic";
  }
> = {
  "1": {
    main: "#2d4a3e",
    accent: "#8b5a2b",
    emissive: "#1a3028",
    shape: "box",
  },
  "2": {
    main: "#1e3a5f",
    accent: "#4a9eff",
    emissive: "#0d1f33",
    shape: "cylinder",
  },
  "3": {
    main: "#3d2b1f",
    accent: "#90ee90",
    emissive: "#1f1510",
    shape: "organic",
  },
  "4": {
    main: "#4a3f35",
    accent: "#dda0dd",
    emissive: "#2a231d",
    shape: "box",
  },
};

export interface OrchidKitModelRef {
  group: THREE.Group | null;
  setTargetRotation: (x: number, y: number) => void;
}

interface OrchidKitModelProps {
  productId: string;
  position: THREE.Vector3;
  isActive: boolean;
  opacity: number;
  scale: number;
  rotationY: number;
  smoothedStatesRef?: React.RefObject<
    { opacity: number; scale: number; rotationY: number }[]
  >;
  stateIndex?: number;
}

export const OrchidKitModel = forwardRef<
  OrchidKitModelRef,
  OrchidKitModelProps
>(
  (
    {
      productId,
      position,
      isActive,
      opacity,
      scale,
      rotationY,
      smoothedStatesRef,
      stateIndex,
    },
    ref,
  ) => {
    const groupRef = useRef<THREE.Group>(null);
    const innerRef = useRef<THREE.Group>(null);
    const glowRef = useRef<THREE.Mesh>(null);
    const targetRotation = useRef({ x: 0, y: 0 });
    const currentRotation = useRef({ x: 0, y: 0 });
    const smoothedScale = useRef(scale);
    const smoothedOpacity = useRef(opacity);
    const smoothedRotationY = useRef(rotationY);

    const config = useMemo(
      () => PRODUCT_CONFIGS[productId] || PRODUCT_CONFIGS["1"],
      [productId],
    );

    // Expose ref methods for external control
    useImperativeHandle(ref, () => ({
      group: groupRef.current,
      setTargetRotation: (x: number, y: number) => {
        targetRotation.current = { x, y };
      },
    }));

    // Generate particles
    const particlePositions = useMemo(() => {
      const positions = new Float32Array(80 * 3);
      for (let i = 0; i < 80; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        const r = 1.5 + Math.random() * 1.5;
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = r * Math.cos(phi);
      }
      return positions;
    }, []);

    useFrame((_, delta) => {
      if (!groupRef.current || !innerRef.current) return;

      // Get target values from smoothed ref if available
      let targetOpacity = opacity;
      let targetScale = scale;
      let targetRotY = rotationY;

      if (smoothedStatesRef?.current && stateIndex !== undefined) {
        const state = smoothedStatesRef.current[stateIndex];
        if (state) {
          targetOpacity = state.opacity;
          targetScale = state.scale;
          targetRotY = state.rotationY;
        }
      }

      // Ultra-smooth lerp factor (frame-rate independent)
      const lerpFactor = 1 - Math.pow(0.001, delta);

      // Smooth all values
      smoothedScale.current +=
        (targetScale - smoothedScale.current) * lerpFactor;
      smoothedOpacity.current +=
        (targetOpacity - smoothedOpacity.current) * lerpFactor;
      smoothedRotationY.current +=
        (targetRotY - smoothedRotationY.current) * lerpFactor;

      // Apply smoothed scale
      groupRef.current.scale.setScalar(smoothedScale.current);

      // Smooth mouse parallax interpolation
      currentRotation.current.x +=
        (targetRotation.current.x - currentRotation.current.x) * lerpFactor;
      currentRotation.current.y +=
        (targetRotation.current.y - currentRotation.current.y) * lerpFactor;

      // Apply rotations: smoothed base rotation + mouse parallax
      innerRef.current.rotation.x = currentRotation.current.x * 0.12;
      innerRef.current.rotation.y =
        smoothedRotationY.current + currentRotation.current.y * 0.15;

      // Update glow opacity
      if (glowRef.current) {
        const mat = glowRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = smoothedOpacity.current * 0.15;
      }
    });

    return (
      <group ref={groupRef} position={position}>
        {/* Ambient glow sphere */}
        <mesh ref={glowRef} scale={2.5}>
          <sphereGeometry args={[1, 16, 16]} />
          <meshBasicMaterial
            color={config.accent}
            transparent
            opacity={0.15}
            side={THREE.BackSide}
          />
        </mesh>

        {/* Floating particles */}
        <points>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[particlePositions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            size={0.04}
            color={config.accent}
            transparent
            opacity={opacity * (isActive ? 0.7 : 0.2)}
            sizeAttenuation
          />
        </points>

        <group ref={innerRef}>
          {/* Main body based on shape */}
          {config.shape === "box" && (
            <RoundedBox args={[1.6, 2.2, 0.7]} radius={0.12} smoothness={4}>
              <meshStandardMaterial
                color={config.main}
                roughness={0.25}
                metalness={0.75}
                emissive={config.emissive}
                emissiveIntensity={isActive ? 0.4 : 0.1}
                transparent
                opacity={opacity}
              />
            </RoundedBox>
          )}

          {config.shape === "cylinder" && (
            <mesh>
              <cylinderGeometry args={[0.7, 0.9, 2, 32]} />
              <meshStandardMaterial
                color={config.main}
                roughness={0.2}
                metalness={0.8}
                emissive={config.emissive}
                emissiveIntensity={isActive ? 0.4 : 0.1}
                transparent
                opacity={opacity}
              />
            </mesh>
          )}

          {config.shape === "organic" && (
            <mesh>
              <icosahedronGeometry args={[1.1, 2]} />
              <meshStandardMaterial
                color={config.main}
                roughness={0.35}
                metalness={0.6}
                emissive={config.emissive}
                emissiveIntensity={isActive ? 0.4 : 0.1}
                transparent
                opacity={opacity}
              />
            </mesh>
          )}

          {/* Glass display panel */}
          <mesh position={[0, 0.4, 0.45]}>
            <RoundedBox args={[1.2, 1, 0.08]} radius={0.04} smoothness={4}>
              <MeshTransmissionMaterial
                backside
                samples={4}
                thickness={0.15}
                chromaticAberration={0.03}
                anisotropy={0.2}
                distortion={0.08}
                distortionScale={0.15}
                temporalDistortion={0.05}
                transparent
                opacity={opacity}
              />
            </RoundedBox>
          </mesh>

          {/* Status LED */}
          <mesh position={[0.55, -0.7, 0.4]}>
            <sphereGeometry args={[0.06, 16, 16]} />
            <meshBasicMaterial
              color={isActive ? "#00ff88" : "#ff4466"}
              transparent
              opacity={opacity}
            />
          </mesh>

          {/* Accent ring */}
          <mesh position={[0, -0.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.8, 0.04, 8, 32]} />
            <meshStandardMaterial
              color={config.accent}
              emissive={config.accent}
              emissiveIntensity={isActive ? 0.8 : 0.2}
              metalness={0.9}
              roughness={0.1}
              transparent
              opacity={opacity}
            />
          </mesh>

          {/* Product glow light */}
          <pointLight
            position={[0, 0, 0.8]}
            intensity={isActive ? 40 : 8}
            color={config.accent}
            distance={4}
          />
        </group>
      </group>
    );
  },
);

OrchidKitModel.displayName = "OrchidKitModel";
