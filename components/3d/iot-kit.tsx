"use client";

import React, { forwardRef, useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeElements } from "@react-three/fiber"; // Changed import

// Use ThreeElements['group'] for proper typing
export const IotKit = forwardRef<THREE.Group, ThreeElements["group"]>(
  (props, ref) => {
    const innerRef = useRef<THREE.Group>(null);

    // Idle Animation
    useFrame(({ clock }) => {
      if (innerRef.current) {
        const t = clock.getElapsedTime();
        innerRef.current.position.y = Math.sin(t * 1.5) * 0.1;
        innerRef.current.rotation.z = Math.sin(t * 0.5) * 0.03;
      }
    });

    return (
      <group ref={ref} {...props} dispose={null}>
        <group ref={innerRef} name="FloatingContainer">
          <group name="SceneContainer">
            {/* Main Body */}
            <mesh castShadow receiveShadow scale={[1.5, 2, 0.5]}>
              <boxGeometry />
              <meshStandardMaterial
                color="#334155"
                roughness={0.2}
                metalness={0.8}
              />
            </mesh>

            {/* Screen */}
            <mesh position={[0, 0.5, 0.3]} scale={[1.2, 1.2, 0.1]}>
              <boxGeometry />
              <meshStandardMaterial color="black" />
            </mesh>

            {/* Light */}
            <pointLight
              position={[0, 1, 1]}
              intensity={50}
              color="#d946ef"
              distance={3}
            />
          </group>
        </group>
      </group>
    );
  },
);

IotKit.displayName = "IotKit";
