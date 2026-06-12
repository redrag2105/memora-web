"use client";

import React, { forwardRef, useRef, useMemo } from "react";
import * as THREE from "three";
import { useFrame, type ThreeElements } from "@react-three/fiber";
import { HERO_RING } from "./ring-3d-config";

function createWaveformCurve(radius: number): THREE.CatmullRomCurve3 {
  const points: THREE.Vector3[] = [];

  for (let i = 0; i <= 64; i++) {
    const t = (i / 64) * Math.PI * 2;
    const wave = Math.sin(t * 8) * 0.025 + Math.sin(t * 14) * 0.012;
    points.push(
      new THREE.Vector3(
        Math.cos(t) * (radius + wave),
        wave * 0.5,
        Math.sin(t) * (radius + wave),
      ),
    );
  }

  return new THREE.CatmullRomCurve3(points, true);
}

const goldMaterial = new THREE.MeshStandardMaterial({
  color: "#c9a962",
  roughness: 0.18,
  metalness: 0.92,
});

const goldDarkMaterial = new THREE.MeshStandardMaterial({
  color: "#a8874a",
  roughness: 0.22,
  metalness: 0.95,
});

const gemMaterial = new THREE.MeshStandardMaterial({
  color: "#f5f0e8",
  roughness: 0.05,
  metalness: 0.1,
  transparent: true,
  opacity: 0.85,
});

/**
 * Hero landing ring — cùng kiến trúc với IotKit cũ:
 * outer group (ref + position từ orchestrator)
 *   └ FloatingContainer (idle float)
 *       └ SceneContainer (geometry + meshScale)
 */
export const HeroRingModel = forwardRef<THREE.Group, ThreeElements["group"]>(
  (props, ref) => {
    const innerRef = useRef<THREE.Group>(null);
    const waveformCurve = useMemo(() => createWaveformCurve(0.92), []);

    useFrame(({ clock }) => {
      if (!innerRef.current) return;
      const t = clock.getElapsedTime();
      innerRef.current.position.y =
        Math.sin(t * HERO_RING.floatSpeed) * HERO_RING.floatAmount;
      innerRef.current.rotation.z =
        Math.sin(t * HERO_RING.floatTiltSpeed) * HERO_RING.floatTiltAmount;
    });

    return (
      <group ref={ref} {...props} dispose={null}>
        <group ref={innerRef} name="FloatingContainer">
          <group
            name="SceneContainer"
            scale={HERO_RING.meshScale}
            rotation={HERO_RING.initialRotation}
          >
            <mesh castShadow receiveShadow material={goldMaterial}>
              <torusGeometry args={[1, 0.09, 32, 128]} />
            </mesh>

            <mesh
              castShadow
              receiveShadow
              material={goldDarkMaterial}
              scale={[0.98, 0.98, 0.98]}
            >
              <torusGeometry args={[1, 0.065, 24, 128]} />
            </mesh>

            <mesh castShadow material={goldDarkMaterial}>
              <tubeGeometry args={[waveformCurve, 128, 0.012, 8, true]} />
            </mesh>

            <mesh castShadow material={goldMaterial} position={[0, 1.02, 0]}>
              <cylinderGeometry args={[0.08, 0.12, 0.14, 16]} />
            </mesh>

            <mesh castShadow material={gemMaterial} position={[0, 1.18, 0]}>
              <octahedronGeometry args={[0.14, 0]} />
            </mesh>

            {[0, 1, 2, 3].map((i) => {
              const angle = (i / 4) * Math.PI * 2;
              return (
                <mesh
                  key={i}
                  castShadow
                  material={goldMaterial}
                  position={[
                    Math.cos(angle) * 0.1,
                    1.1,
                    Math.sin(angle) * 0.1,
                  ]}
                  rotation={[0, -angle, 0.25]}
                >
                  <boxGeometry args={[0.025, 0.18, 0.025]} />
                </mesh>
              );
            })}

            <pointLight
              position={[0, 1, 1]}
              intensity={50}
              color="#c9a962"
              distance={3}
            />
          </group>
        </group>
      </group>
    );
  },
);

HeroRingModel.displayName = "HeroRingModel";
