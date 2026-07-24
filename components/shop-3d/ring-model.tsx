"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import {
  type RingStudioConfig,
  getFinishParams,
  getMetalColor,
  getTubeRadius,
} from "./ring-studio-config";

type RingModelProps = {
  config: RingStudioConfig;
  autoRotate?: boolean;
};

function buildEngravingPoints(
  type: RingStudioConfig["engraving"],
  radius: number,
): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const segments = type === "fingerprint" ? 120 : 80;

  for (let i = 0; i <= segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    let y = 0;
    let r = radius;

    if (type === "fingerprint") {
      r += Math.sin(t * 6) * 0.04 + Math.cos(t * 11) * 0.025;
      y = Math.sin(t * 3) * 0.06;
    } else if (type === "pulse") {
      y = Math.sin(t * 4) * 0.12 * Math.abs(Math.sin(t * 2));
      r += Math.cos(t * 8) * 0.02;
    } else if (type === "voice") {
      y = (Math.sin(t * 9) + Math.sin(t * 17) * 0.5) * 0.08;
      r += Math.sin(t * 5) * 0.03;
    }

    points.push(new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r));
  }

  return points;
}

export function RingModel({ config, autoRotate = true }: RingModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRadius = 1;
  const tubeRadius = getTubeRadius(config.width);
  const metalColor = config.metalColor ?? getMetalColor(config.metal);
  const finishDefaults = getFinishParams(config.finish);
  const roughness = config.finishRoughness ?? finishDefaults.roughness;
  const metalness = config.finishMetalness ?? finishDefaults.metalness;

  const stoneColor = useMemo(() => {
    if (config.stoneColor) return config.stoneColor;
    if (config.stone === "diamond") return "#f4f7ff";
    if (config.stone === "sapphire") return "#4a6fa5";
    return "#ffffff";
  }, [config.stone, config.stoneColor]);

  const transform = config.engravingTransform ?? { orbit: 0, scale: 1, rotate: 0 };
  const placement = config.engravingPlacement ?? "outer";
  const engravingRadius =
    placement === "inner"
      ? ringRadius - tubeRadius * 0.35
      : ringRadius + tubeRadius * 0.55;

  const engravingPoints = useMemo(() => {
    if (config.engraving === "none") return [];
    return buildEngravingPoints(config.engraving, engravingRadius);
  }, [config.engraving, engravingRadius]);

  useFrame((_, delta) => {
    if (!groupRef.current || !autoRotate) return;
    groupRef.current.rotation.z += delta * 0.35;
  });

  return (
    <group ref={groupRef} rotation={[Math.PI / 2, 0, 0]}>
      <mesh castShadow receiveShadow renderOrder={10}>
        <torusGeometry args={[ringRadius, tubeRadius, 64, 128]} />
        <meshStandardMaterial
          color={metalColor}
          roughness={roughness}
          metalness={metalness}
          envMapIntensity={1.75}
          transparent={false}
          depthTest
          depthWrite
        />
      </mesh>

      <mesh renderOrder={10}>
        <torusGeometry args={[ringRadius, tubeRadius * 0.92, 64, 128]} />
        <meshStandardMaterial
          color={metalColor}
          roughness={Math.min(roughness + 0.08, 1)}
          metalness={metalness * 0.95}
          side={THREE.BackSide}
          envMapIntensity={1.35}
          transparent={false}
          depthTest
          depthWrite
        />
      </mesh>

      {config.engraving !== "none" && engravingPoints.length > 0 && (
        <group
          rotation={[0, (transform.orbit * Math.PI) / 180, (transform.rotate * Math.PI) / 180]}
          scale={[transform.scale, transform.scale, transform.scale]}
        >
          <Line
            points={engravingPoints}
            color="#8a7348"
            lineWidth={1.2}
            transparent
            opacity={placement === "inner" ? 0.7 : 0.85}
          />
        </group>
      )}

      {config.stone !== "none" && (
        <group position={[0, ringRadius + tubeRadius * 0.35, 0]}>
          <mesh castShadow>
            <octahedronGeometry args={[tubeRadius * 1.35, 0]} />
            <meshStandardMaterial
              color={stoneColor}
              roughness={config.stone === "diamond" ? 0.05 : 0.2}
              metalness={config.stone === "diamond" ? 0.1 : 0.4}
              envMapIntensity={2}
              emissive={config.stone === "diamond" ? "#aaccff" : "#1a3050"}
              emissiveIntensity={config.stone === "diamond" ? 0.15 : 0.08}
            />
          </mesh>
          <mesh position={[0, -tubeRadius * 0.5, 0]}>
            <cylinderGeometry args={[tubeRadius * 0.35, tubeRadius * 0.55, tubeRadius * 0.6, 16]} />
            <meshStandardMaterial
              color={metalColor}
              roughness={roughness}
              metalness={metalness}
              envMapIntensity={1.2}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
