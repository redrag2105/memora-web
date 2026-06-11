"use client";

import { memo, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { Group } from "three";
import type { Region } from "./mock-data";

type PlantPart = "root" | "stem" | "leaf" | "flower";
type ViewportVariant = "orchid" | "globe" | "greenhouse";

interface Expert3DViewportProps {
  variant: ViewportVariant;
  activePart?: PlantPart;
  diseaseMode?: boolean;
  activeRegion?: Region;
  className?: string;
  onPartSelect?: (part: PlantPart) => void;
  onRegionSelect?: (region: Region) => void;
}

function AnimatedGroup({ children, speed = 0.4 }: { children: ReactNode; speed?: number }) {
  const groupRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) return;
    group.rotation.y += 0.0035 * speed;
    group.position.y = Math.sin(clock.elapsedTime * (speed + 0.4)) * 0.08;
  });

  return <group ref={groupRef}>{children}</group>;
}

function OrchidModel({
  activePart,
  diseaseMode = false,
  onPartSelect,
}: Pick<Expert3DViewportProps, "activePart" | "diseaseMode" | "onPartSelect">) {
  const baseLeafColor = diseaseMode ? "#b66f59" : "#6ba87e";
  const baseFlowerColor = diseaseMode ? "#9f5f80" : "#ddb8ca";

  const partColor = (part: PlantPart, fallback: string) =>
    activePart === part ? "#9f5f80" : fallback;

  const handlePartClick = (part: PlantPart) => (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    onPartSelect?.(part);
  };

  return (
    <AnimatedGroup>
      <group position={[0, -0.35, 0]}>
        <mesh position={[0, -1.18, 0]} rotation={[Math.PI / 2, 0, 0]} onClick={handlePartClick("root")}>
          <torusGeometry args={[0.72, 0.12, 18, 48]} />
          <meshStandardMaterial color={partColor("root", diseaseMode ? "#8f6a5e" : "#8a6f61")} metalness={0.15} roughness={0.75} />
        </mesh>

        <mesh position={[0, -0.2, 0]} onClick={handlePartClick("stem")}>
          <cylinderGeometry args={[0.08, 0.11, 1.9, 18]} />
          <meshStandardMaterial color={partColor("stem", diseaseMode ? "#7f8d62" : "#7b9e65")} roughness={0.6} />
        </mesh>

        <mesh position={[-0.42, 0.05, 0.08]} rotation={[0.3, 0, -0.65]} scale={[1.45, 0.38, 0.14]} onClick={handlePartClick("leaf")}>
          <sphereGeometry args={[0.52, 28, 28]} />
          <meshStandardMaterial color={partColor("leaf", baseLeafColor)} roughness={0.45} />
        </mesh>

        <mesh position={[0.48, -0.1, -0.04]} rotation={[-0.2, 0.25, 0.78]} scale={[1.38, 0.32, 0.14]} onClick={handlePartClick("leaf")}>
          <sphereGeometry args={[0.56, 28, 28]} />
          <meshStandardMaterial color={partColor("leaf", baseLeafColor)} roughness={0.45} />
        </mesh>

        <mesh position={[0, 0.96, 0]} onClick={handlePartClick("flower")}>
          <sphereGeometry args={[0.34, 30, 30]} />
          <meshStandardMaterial color={partColor("flower", baseFlowerColor)} roughness={0.35} metalness={0.08} />
        </mesh>

        <mesh position={[0.18, 1.15, 0.18]} rotation={[0.22, 0.3, 0.12]} onClick={handlePartClick("flower")}>
          <sphereGeometry args={[0.18, 22, 22]} />
          <meshStandardMaterial color={partColor("flower", baseFlowerColor)} roughness={0.35} />
        </mesh>
      </group>
    </AnimatedGroup>
  );
}

function GlobeModel({
  activeRegion,
  onRegionSelect,
}: Pick<Expert3DViewportProps, "activeRegion" | "onRegionSelect">) {
  const markers = useMemo(
    () => [
      { id: "north-vietnam" as const, position: [0.18, 0.42, 1.02] as [number, number, number] },
      { id: "central-vietnam" as const, position: [0.2, 0.02, 1.08] as [number, number, number] },
      { id: "south-vietnam" as const, position: [0.1, -0.34, 1.03] as [number, number, number] },
    ],
    []
  );

  return (
    <AnimatedGroup speed={0.6}>
      <mesh>
        <sphereGeometry args={[1.18, 42, 42]} />
        <meshStandardMaterial color="#dce8f0" roughness={0.55} metalness={0.08} />
      </mesh>
      <mesh rotation={[0.18, -0.4, 0]}>
        <torusGeometry args={[1.38, 0.05, 12, 60]} />
        <meshStandardMaterial color="#c9d8e3" metalness={0.5} roughness={0.45} />
      </mesh>
      {markers.map((marker) => (
        <mesh
          key={marker.id}
          position={marker.position}
          onClick={(event) => {
            event.stopPropagation();
            onRegionSelect?.(marker.id);
          }}
        >
          <sphereGeometry args={[activeRegion === marker.id ? 0.12 : 0.08, 18, 18]} />
          <meshStandardMaterial color={activeRegion === marker.id ? "#9f5f80" : "#14281d"} emissive={activeRegion === marker.id ? "#9f5f80" : "#000000"} emissiveIntensity={activeRegion === marker.id ? 0.3 : 0} />
        </mesh>
      ))}
    </AnimatedGroup>
  );
}

function GreenhouseModel() {
  return (
    <AnimatedGroup speed={0.32}>
      <group>
        <mesh position={[0, -1.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.55, 48]} />
          <meshStandardMaterial color="#e7ddd2" roughness={0.85} />
        </mesh>

        <mesh position={[0, -0.15, 0]}>
          <boxGeometry args={[2.2, 1.8, 1.6]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.12} roughness={0.1} metalness={0.2} />
        </mesh>

        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[2.28, 0.08, 1.68]} />
          <meshStandardMaterial color="#8a6f61" roughness={0.5} />
        </mesh>

        <mesh position={[0, 0.1, 0.58]}>
          <boxGeometry args={[1.7, 0.05, 0.05]} />
          <meshStandardMaterial color="#f5d77c" emissive="#f5d77c" emissiveIntensity={0.45} />
        </mesh>

        <mesh position={[0, -0.55, 0]}>
          <cylinderGeometry args={[0.06, 0.08, 1.1, 18]} />
          <meshStandardMaterial color="#6f8d57" roughness={0.6} />
        </mesh>
        <mesh position={[-0.32, -0.1, 0.08]} rotation={[0.2, 0, -0.75]} scale={[1.12, 0.28, 0.12]}>
          <sphereGeometry args={[0.52, 26, 26]} />
          <meshStandardMaterial color="#73a37e" roughness={0.45} />
        </mesh>
        <mesh position={[0.34, -0.22, -0.04]} rotation={[-0.18, 0.18, 0.84]} scale={[1.1, 0.26, 0.12]}>
          <sphereGeometry args={[0.54, 26, 26]} />
          <meshStandardMaterial color="#73a37e" roughness={0.45} />
        </mesh>

        <mesh position={[-0.9, 0.18, 0.3]}>
          <sphereGeometry args={[0.07, 16, 16]} />
          <meshStandardMaterial color="#9dd5f5" emissive="#9dd5f5" emissiveIntensity={0.55} />
        </mesh>
        <mesh position={[0.9, 0.42, -0.2]}>
          <sphereGeometry args={[0.07, 16, 16]} />
          <meshStandardMaterial color="#9dd5f5" emissive="#9dd5f5" emissiveIntensity={0.55} />
        </mesh>
      </group>
    </AnimatedGroup>
  );
}

export const Expert3DViewport = memo(function Expert3DViewport({
  variant,
  activePart,
  diseaseMode = false,
  activeRegion,
  className,
  onPartSelect,
  onRegionSelect,
}: Expert3DViewportProps) {
  return (
    <div className={className ?? "h-80 w-full"}>
      <Canvas camera={{ position: [0, 0.8, 4.8], fov: 36 }} dpr={[1, 1.8]}>
        <color attach="background" args={["#f7f2ee"]} />
        <ambientLight intensity={1.2} />
        <directionalLight position={[4, 6, 6]} intensity={2.2} color="#fff4e8" />
        <pointLight position={[-3, 2, 3]} intensity={20} color="#9f5f80" distance={12} />
        <OrbitControls enablePan={false} enableZoom={false} autoRotate={variant === "globe"} autoRotateSpeed={0.8} />

        {variant === "orchid" && <OrchidModel activePart={activePart} diseaseMode={diseaseMode} onPartSelect={onPartSelect} />}
        {variant === "globe" && <GlobeModel activeRegion={activeRegion} onRegionSelect={onRegionSelect} />}
        {variant === "greenhouse" && <GreenhouseModel />}
      </Canvas>
    </div>
  );
});