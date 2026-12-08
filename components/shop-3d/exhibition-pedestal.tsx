"use client";

/**
 * Simple statue-style plinth — solid enough to carry the ring,
 * still non-interactive so orbit only hits the jewelry.
 */
export function ExhibitionPedestal() {
  const stone = "#e8e0d4";
  const stoneDeep = "#ddd4c6";
  const gold = "#c9ad7a";

  const noRaycast = () => null;

  return (
    <group>
      {/* Base plinth */}
      <mesh
        castShadow
        receiveShadow
        position={[0, -1.55, 0]}
        raycast={noRaycast}
      >
        <cylinderGeometry args={[0.95, 1.05, 0.22, 48]} />
        <meshStandardMaterial
          color={stoneDeep}
          roughness={0.78}
          metalness={0.04}
        />
      </mesh>

      {/* Main body — solid statue block */}
      <mesh
        castShadow
        receiveShadow
        position={[0, -0.85, 0]}
        raycast={noRaycast}
      >
        <cylinderGeometry args={[0.72, 0.88, 1.2, 48]} />
        <meshStandardMaterial color={stone} roughness={0.7} metalness={0.05} />
      </mesh>

      {/* Cap / display top — wider than the ring */}
      <mesh
        castShadow
        receiveShadow
        position={[0, -0.18, 0]}
        raycast={noRaycast}
      >
        <cylinderGeometry args={[0.92, 0.78, 0.16, 48]} />
        <meshStandardMaterial
          color="#f3eee5"
          roughness={0.48}
          metalness={0.1}
        />
      </mesh>

      {/* Thin gold rim */}
      <mesh
        position={[0, -0.095, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        raycast={noRaycast}
      >
        <torusGeometry args={[0.88, 0.012, 8, 64]} />
        <meshStandardMaterial color={gold} roughness={0.32} metalness={0.88} />
      </mesh>

      <pointLight
        position={[0, 0.15, 0]}
        intensity={0.22}
        distance={2.2}
        decay={2}
        color="#fff8ee"
      />
    </group>
  );
}
