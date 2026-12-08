"use client";

import { memo, Suspense, useEffect, useMemo } from "react";
import { Canvas, useLoader, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Group } from "three";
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

function BaseRing({ modelUrl, rotation, onReady }: { modelUrl: string; rotation: number; onReady: () => void }) {
  const { scene } = useLoader(GLTFLoader, modelUrl);
  const model = useMemo(() => {
    const group = new Group();
    group.add(scene.clone(true));
    normalizeRingObject(group);
    return group;
  }, [scene]);

  useEffect(() => {
    onReady();
  }, [onReady]);

  return (
    <group rotation={[0, rotation, 0]} dispose={null}>
      <primitive object={model} />
    </group>
  );
}

export function PublicRingCanvas({ modelUrl, rotation, onReady, onUnavailable }: {
  modelUrl: string;
  rotation: number;
  onReady: () => void;
  onUnavailable: () => void;
}) {
  return (
    <Canvas
      camera={{ position: [1.2, 0.85, 1.4], fov: 32 }}
      dpr={[1, 1.5]}
      frameloop="demand"
    >
      <Suspense fallback={null}>
        <PreviewEnvironment onUnavailable={onUnavailable} />
        <BaseRing modelUrl={modelUrl} rotation={rotation} onReady={onReady} />
      </Suspense>
      <OrbitControls enablePan={false} enableZoom={false} makeDefault />
    </Canvas>
  );
}
