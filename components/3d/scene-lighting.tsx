"use client";

import { Environment, Lightformer } from "@react-three/drei";

/** Procedural IBL — no external HDR fetch; gives metal materials readable reflections. */
function RingEnvironment({ intensity = 1 }: { intensity?: number }) {
  return (
    <Environment resolution={256} background={false}>
      <Lightformer
        intensity={1.85 * intensity}
        color="#fffaf3"
        rotation={[0, 0, 0]}
        position={[0, 4.5, -6]}
        scale={[12, 8, 1]}
      />
      <Lightformer
        intensity={1.2 * intensity}
        color="#f5e6c8"
        rotation={[0, Math.PI / 2, 0]}
        position={[-6, 2, 2]}
        scale={[10, 18, 1]}
      />
      <Lightformer
        intensity={1.05 * intensity}
        color="#ffffff"
        rotation={[0, -Math.PI / 2, 0]}
        position={[6, 1.5, 2]}
        scale={[10, 18, 1]}
      />
      <Lightformer
        intensity={0.65 * intensity}
        color="#e8d8b8"
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, -4, 0]}
        scale={[14, 14, 1]}
      />
    </Environment>
  );
}

/** Local lighting — không tải HDR từ CDN. */
export function SceneLighting({
  variant = "hero",
}: {
  variant?: "hero" | "showcase" | "living-memory";
}) {
  if (variant === "living-memory") {
    return (
      <>
        <RingEnvironment intensity={0.95} />
        <ambientLight intensity={0.58} />
        <hemisphereLight args={["#fff8f0", "#142830", 0.88]} />
        <directionalLight
          position={[5, 8, 6]}
          intensity={2.45}
          color="#fff5e8"
        />
        <directionalLight
          position={[-4, 4, -2]}
          intensity={1.45}
          color="#f0d8a8"
        />
        <directionalLight position={[0, 2, 9]} intensity={1.25} color="#ffffff" />
        <pointLight
          position={[3, 4, 5]}
          intensity={42}
          color="#ffe8c8"
          distance={14}
          decay={2}
        />
        <pointLight
          position={[-3, 2.5, 4]}
          intensity={28}
          color="#ffffff"
          distance={12}
          decay={2}
        />
      </>
    );
  }

  if (variant === "showcase") {
    return (
      <>
        <RingEnvironment intensity={0.85} />
        <ambientLight intensity={0.5} />
        <hemisphereLight args={["#fff8ee", "#1a1512", 0.78]} />
        <directionalLight position={[5, 8, 6]} intensity={2.1} color="#fffaf3" />
        <directionalLight
          position={[-4, 3, -3]}
          intensity={1.0}
          color="#e8c992"
        />
        <directionalLight position={[0, 1, 8]} intensity={0.85} color="#ffffff" />
        <pointLight
          position={[2, 3, 4]}
          intensity={32}
          color="#f5e8c8"
          distance={12}
          decay={2}
        />
      </>
    );
  }

  return (
    <>
      <RingEnvironment intensity={0.9} />
      <ambientLight intensity={0.72} />
      <hemisphereLight args={["#fffdf8", "#3d3630", 0.85]} />
      <directionalLight position={[8, 10, 6]} intensity={2.35} castShadow />
      <directionalLight
        position={[-5, 6, -4]}
        intensity={1.25}
        color="#f5ead8"
      />
      <directionalLight position={[0, 4, 10]} intensity={1.35} color="#fffaf3" />
      <pointLight
        position={[-6, 4, 4]}
        intensity={48}
        color="#e0c878"
        distance={14}
        decay={2}
      />
      <pointLight
        position={[6, -2, 2]}
        intensity={30}
        color="#ffffff"
        distance={12}
        decay={2}
      />
      <pointLight
        position={[4, 6, 6]}
        intensity={26}
        color="#fff8ee"
        distance={12}
        decay={2}
      />
    </>
  );
}
