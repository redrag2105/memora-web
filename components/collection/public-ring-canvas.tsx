"use client";

import { memo, Suspense, useEffect, useMemo } from "react";
import { Canvas, useLoader, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Group, Mesh, MeshStandardMaterial, type Material } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { normalizeRingObject } from "@/components/3d/prepare-ring-model";

const PreviewEnvironment = memo(function PreviewEnvironment({ onUnavailable }: { onUnavailable: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);

  useEffect(() => {
    canvas.addEventListener("webglcontextlost", onUnavailable);
    return () => canvas.removeEventListener("webglcontextlost", onUnavailable);
  }, [canvas, onUnavailable]);

  return (
    <Environment resolution={128}>
      <color attach="background" args={["#737577"]} />
      <Lightformer intensity={3} position={[2, 3, 2]} target={[0, 0, 0]} scale={[3, 4, 1]} />
      <Lightformer intensity={1.6} position={[-3, 1, 2]} target={[0, 0, 0]} scale={[1.5, 4, 1]} />
      <Lightformer intensity={2} position={[0, 2, -3]} target={[0, 0, 0]} scale={[4, 2, 1]} />
    </Environment>
  );
});

type DesignLook = { modelUrl: string; metalColor: string; showGemstones: boolean };

function BaseRing({ modelUrl, metalColor, showGemstones, rotation, onReady }: DesignLook & { rotation: number; onReady: () => void }) {
  const { scene } = useLoader(GLTFLoader, modelUrl);
  const aspect = useThree(({ size }) => size.width / Math.max(size.height, 1));
  const { group, materials } = useMemo(() => {
    const group = new Group();
    const materials = new Map<Material, Material>();
    group.add(scene.clone(true));
    group.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      if (node.name.toLowerCase().includes("gem")) {
        if (!showGemstones) node.visible = false;
        return;
      }
      const withMetalColor = (source: Material) => {
        if (!(source instanceof MeshStandardMaterial)) return source;
        const cached = materials.get(source);
        if (cached) return cached;
        const colored = source.clone();
        colored.color.set(metalColor);
        colored.roughness = Math.max(colored.roughness, 0.2);
        materials.set(source, colored);
        return colored;
      };
      node.material = Array.isArray(node.material) ? node.material.map(withMetalColor) : withMetalColor(node.material);
    });
    normalizeRingObject(group);
    return { group, materials };
  }, [scene, metalColor, showGemstones]);

  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);

  useEffect(() => {
    onReady();
  }, [onReady]);

  return (
    <group rotation={[-0.15, rotation, 0]} scale={Math.min(1, aspect * 1.15)} dispose={null}>
      <primitive object={group} />
    </group>
  );
}

export function PublicRingCanvas({ modelUrl, metalColor, showGemstones, rotation, onReady, onUnavailable }: DesignLook & {
  rotation: number;
  onReady: () => void;
  onUnavailable: () => void;
}) {
  return (
    <Canvas
      camera={{ position: [1.45, 1.05, 1.8], fov: 41 }}
      dpr={[1, 1.5]}
      frameloop="demand"
    >
      <Suspense fallback={null}>
        <PreviewEnvironment onUnavailable={onUnavailable} />
        <BaseRing modelUrl={modelUrl} metalColor={metalColor} showGemstones={showGemstones} rotation={rotation} onReady={onReady} />
      </Suspense>
      <OrbitControls enablePan={false} enableZoom={false} makeDefault />
    </Canvas>
  );
}
