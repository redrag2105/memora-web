import { useTexture } from "@react-three/drei";
import { extend, type ThreeElement } from "@react-three/fiber";
import type { RefObject } from "react";
import { DoubleSide, type Group } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const ocean = "#142b40", brass = "#b99362", velvet = "#cfb48d";
extend({ RoundedBoxGeometry });
declare module "@react-three/fiber" {
  interface ThreeElements { roundedBoxGeometry: ThreeElement<typeof RoundedBoxGeometry> }
}

function Shell({ size, at = [0, 0, 0], radius = .055, color = ocean, metalness = .18, roughness = .44 }:
  { size: [number, number, number]; at?: [number, number, number]; radius?: number; color?: string; metalness?: number; roughness?: number }) {
  const [x, y, z] = size;
  return (
    <mesh position={at}>
      <roundedBoxGeometry args={[x, y, z, 2, radius]} />
      <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
    </mesh>
  );
}

// Concept packaging and vehicle are native geometry, separate from the catalog meshes.
export function RingBox({ box, lid }: { box: RefObject<Group | null>; lid: RefObject<Group | null> }) {
  const logo = useTexture("/brand/memora-lockup.webp");
  return (
    <group ref={box}>
      <Shell size={[2.06, .21, 1.96]} at={[0, .105, 0]} radius={.096} />
      <Shell size={[2.02, .26, .14]} at={[0, .254, -.91]} />
      <Shell size={[2.02, .26, .14]} at={[0, .254, .91]} />
      <Shell size={[.14, .26, 1.72]} at={[-.938, .254, 0]} />
      <Shell size={[.14, .26, 1.72]} at={[.938, .254, 0]} />
      <Shell size={[1.77, .32, .72]} at={[0, .272, -.485]} radius={.105} color={velvet} metalness={0} roughness={1} />
      <Shell size={[1.77, .32, .72]} at={[0, .272, .485]} radius={.105} color={velvet} metalness={0} roughness={1} />
      <Shell size={[1.71, .035, .29]} at={[0, .185, 0]} color="#745d47" metalness={0} roughness={1} />
      <Shell size={[.28, .065, .033]} at={[0, .33, .989]} color={brass} metalness={.63} />
      <group ref={lid} position={[0, .384, -.965]}>
        <Shell size={[2.06, .13, 1.96]} at={[0, .355, .965]} radius={.063} />
        <Shell size={[2.02, .30, .12]} at={[0, .159, .06]} />
        <Shell size={[2.02, .30, .12]} at={[0, .159, 1.87]} />
        <Shell size={[.12, .30, 1.78]} at={[-.954, .159, .965]} />
        <Shell size={[.12, .30, 1.78]} at={[.954, .159, .965]} />
        <Shell size={[1.82, .065, 1.73]} at={[0, .286, .965]} radius={.032} color="#e0cba7" metalness={0} roughness={.91} />
        <mesh position={[0, .431, .965]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[.92, .46]} />
          <meshBasicMaterial map={logo} alphaTest={.08} transparent toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

export function AssemblyVehicle({ van, door, wheels }: {
  van: RefObject<Group | null>; door: RefObject<Group | null>; wheels: RefObject<(Group | null)[]>;
}) {
  const logo = useTexture("/brand/memora-lockup.webp");
  const glazing = "#213342";
  return (
    <group ref={van}>
      <Shell size={[3.14, .115, 1.22]} at={[-.02, .404, 0]} color="#172127" />
      <Shell size={[2.2, .16, 1.26]} at={[-.473, .532, 0]} />
      <Shell size={[2.19, .145, 1.24]} at={[-.475, 1.463, 0]} />
      <Shell size={[2.16, 1.01, .12]} at={[-.48, 1.006, .568]} />
      <Shell size={[2.16, 1.01, .12]} at={[-.48, 1.006, -.568]} />
      <Shell size={[.105, .9, 1.03]} at={[.58, 1.01, 0]} color="#2e4050" />
      <Shell size={[1.08, .29, 1.24]} at={[1.01, .626, 0]} />
      <Shell size={[.64, .64, 1.17]} at={[.80, 1.054, 0]} radius={.14} />
      <Shell size={[.54, .38, .038]} at={[.89, 1.141, .59]} radius={.07} color={glazing} metalness={.75} roughness={.18} />
      <Shell size={[.54, .38, .038]} at={[.89, 1.141, -.59]} radius={.07} color={glazing} metalness={.75} roughness={.18} />
      <mesh position={[1.112, 1.116, 0]} rotation={[0, Math.PI / 2, -.36]}>
        <planeGeometry args={[1.02, .385]} />
        <meshStandardMaterial color={glazing} metalness={.56} roughness={.19} side={DoubleSide} />
      </mesh>
      <Shell size={[.075, .13, 1.23]} at={[1.58, .465, 0]} color="#273940" />
      <Shell size={[.037, .12, .245]} at={[1.56, .717, -.412]} color="#fff2cd" metalness={.3} roughness={.2} />
      <Shell size={[.037, .12, .245]} at={[1.56, .717, .412]} color="#fff2cd" metalness={.3} roughness={.2} />
      <Shell size={[.04, .135, .48]} at={[1.56, .656, 0]} color="#0e1d25" metalness={.2} />
      <Shell size={[1.8, .018, .022]} at={[-.455, .81, .631]} color={brass} metalness={.66} />
      <Shell size={[1.8, .018, .022]} at={[-.455, .81, -.631]} color={brass} metalness={.66} />
      <Shell size={[.14, .025, .022]} at={[.806, .884, .638]} color={brass} />
      <mesh position={[-.469, 1.116, .637]}>
        <planeGeometry args={[.93, .464]} />
        <meshBasicMaterial map={logo} alphaTest={.08} transparent toneMapped={false} />
      </mesh>
      <group ref={door} position={[-1.557, .58, .571]}>
        <Shell size={[.092, .88, 1.14]} at={[-.039, .428, -.571]} />
        <Shell size={[.016, .116, .43]} at={[-.09, .33, -.571]} color="#1e303e" />
        <Shell size={[.022, .036, .14]} at={[-.102, .338, -.57]} color={brass} metalness={.65} />
      </group>
      <Shell size={[.034, .16, .079]} at={[-1.597, .747, -.599]} color="#793641" />
      <Shell size={[.034, .16, .079]} at={[-1.597, .747, .599]} color="#793641" />
      {[-1.03, 1.075].flatMap((x) => [-.615, .615].map((z) => [x, z])).map(([x, z], index) => (
        <group position={[x, .322, z]} key={index} ref={(object) => { wheels.current[index] = object; }}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[.322, .322, .155, 28]} />
            <meshStandardMaterial color="#192126" roughness={.91} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[.203, .203, .167, 24]} />
            <meshStandardMaterial color="#87929a" roughness={.27} metalness={.73} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[.073, .073, .177, 16]} />
            <meshStandardMaterial color="#223443" metalness={.61} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

