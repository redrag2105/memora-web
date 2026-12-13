import { useTexture } from "@react-three/drei";
import { extend, type ThreeElement } from "@react-three/fiber";
import type { RefObject } from "react";
import { DoubleSide, Shape, type Group } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { boxInteriorCeiling, boxSize, cargoFloor, cargoRear, seatElevation } from "./assembly-blocking";

const ocean = "#142b40", brass = "#b99362", velvet = "#cfb48d";
const cabin = new Shape();
cabin.moveTo(.56, .55);
cabin.lineTo(1.58, .55);
cabin.quadraticCurveTo(1.61, .59, 1.59, .70);
cabin.quadraticCurveTo(1.56, .78, 1.23, .84);
cabin.lineTo(.94, 1.36);
cabin.quadraticCurveTo(.89, 1.47, .76, 1.47);
cabin.lineTo(.56, 1.47);
cabin.closePath();
const sideGlass = new Shape();
sideGlass.moveTo(.61, .914);
sideGlass.lineTo(1.168, .91);
sideGlass.lineTo(.927, 1.327);
sideGlass.quadraticCurveTo(.89, 1.373, .798, 1.381);
sideGlass.lineTo(.61, 1.381);
sideGlass.closePath();

const sill = new Shape();
sill.moveTo(-1.53, .422);
for (const axle of [-1.03, 1.075]) {
  sill.lineTo(axle - .355, .422);
  sill.quadraticCurveTo(axle - .34, .697, axle, .704);
  sill.quadraticCurveTo(axle + .34, .697, axle + .355, .422);
}
sill.lineTo(1.53, .422);
sill.lineTo(1.53, .73);
sill.lineTo(-1.53, .73);
sill.closePath();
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
      <Shell size={[boxSize[0], .21, boxSize[2]]} at={[0, .105, 0]} radius={.096} metalness={.08} roughness={.72} />
      <Shell size={[2.02, .26, .14]} at={[0, .254, -.91]} />
      <Shell size={[2.02, .26, .14]} at={[0, .254, .91]} />
      <Shell size={[.14, .26, 1.72]} at={[-.938, .254, 0]} />
      <Shell size={[.14, .26, 1.72]} at={[.938, .254, 0]} />
      <Shell size={[1.78, .064, 1.71]} at={[0, seatElevation - .032, 0]} radius={.031} color={velvet} metalness={0} roughness={1} />
      <Shell size={[1.77, .11, .18]} at={[0, .237, -.757]} radius={.046} color="#dbc5a6" metalness={0} roughness={1} />
      <Shell size={[1.77, .11, .18]} at={[0, .237, .757]} radius={.046} color="#dbc5a6" metalness={0} roughness={1} />
      <Shell size={[.28, .065, .033]} at={[0, .33, .989]} color={brass} metalness={.63} />
      {[-.62, .62].map((x) => (
        <mesh key={x} position={[x, .383, -.963]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[.034, .034, .23, 16]} />
          <meshStandardMaterial color="#a78455" metalness={.71} roughness={.35} />
        </mesh>
      ))}
      <group ref={lid} position={[0, .384, -.965]}>
        <Shell size={[2.06, .13, 1.96]} at={[0, boxSize[1] - .449, .965]} radius={.063} metalness={.08} roughness={.66} />
        <Shell size={[2.02, .45, .12]} at={[0, .233, .06]} />
        <Shell size={[2.02, .45, .12]} at={[0, .233, 1.87]} />
        <Shell size={[.12, .45, 1.78]} at={[-.954, .233, .965]} />
        <Shell size={[.12, .45, 1.78]} at={[.954, .233, .965]} />
        <Shell size={[1.82, .053, 1.73]} at={[0, boxInteriorCeiling - .3575, .965]} radius={.025} color="#e0cba7" metalness={0} roughness={.91} />
        <mesh position={[0, boxInteriorCeiling - .390, 1.03]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[.59, .305]} />
          <meshBasicMaterial map={logo} alphaTest={.09} transparent opacity={.78} toneMapped={false} />
        </mesh>
        <mesh position={[0, boxSize[1] - .379, .965]} rotation={[-Math.PI / 2, 0, 0]}>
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
      <Shell size={[2.2, .16, 1.26]} at={[-.473, cargoFloor - .08, 0]} />
      <Shell size={[2.19, .145, 1.24]} at={[-.475, 1.463, 0]} />
      <Shell size={[2.16, 1.01, .12]} at={[-.48, 1.006, .568]} />
      <Shell size={[2.16, 1.01, .12]} at={[-.48, 1.006, -.568]} />
      <Shell size={[.105, .9, 1.03]} at={[.58, 1.01, 0]} color="#2e4050" />
      <mesh position={[0, 0, -.565]}>
        <extrudeGeometry args={[cabin, { depth: 1.13, bevelSize: .035, bevelThickness: .032, bevelSegments: 3, steps: 1 }]} />
        <meshPhysicalMaterial color="#192f47" clearcoat={.57} clearcoatRoughness={.29} metalness={.49} roughness={.32} />
      </mesh>
      {[-.60, .60].map((z) => (
        <group key={z}>
          <mesh position={[0, 0, z]}>
            <shapeGeometry args={[sideGlass, 12]} />
            <meshPhysicalMaterial color={glazing} clearcoat={.85} metalness={.56} roughness={.21} side={DoubleSide} />
          </mesh>
          <mesh position={[0, 0, z * 1.05]}>
            <shapeGeometry args={[sill, 10]} />
            <meshStandardMaterial color="#1b2c3c" metalness={.32} roughness={.36} side={DoubleSide} />
          </mesh>
          <Shell at={[1.09, .965, z * 1.10]} size={[.13, .073, .13]} radius={.025} color="#263b52" />
        </group>
      ))}
      <mesh position={[1.108, 1.111, 0]} rotation={[0, Math.PI / 2, -.52]}>
        <planeGeometry args={[.98, .49]} />
        <meshPhysicalMaterial color={glazing} clearcoat={.8} metalness={.54} roughness={.19} side={DoubleSide} />
      </mesh>
      <Shell size={[.075, .13, 1.23]} at={[1.58, .465, 0]} color="#273940" />
      <Shell size={[.037, .12, .245]} at={[1.56, .717, -.412]} color="#fff2cd" metalness={.3} roughness={.2} />
      <Shell size={[.037, .12, .245]} at={[1.56, .717, .412]} color="#fff2cd" metalness={.3} roughness={.2} />
      <Shell size={[.04, .135, .48]} at={[1.56, .656, 0]} color="#0e1d25" metalness={.2} />
      {[.616, .657, .696].map((y) => (
        <Shell key={y} size={[.025, .008, .44]} at={[1.587, y, 0]} radius={.003} color="#6c7b83" metalness={.63} />
      ))}
      <Shell size={[1.8, .018, .022]} at={[-.455, .81, .631]} color={brass} metalness={.66} />
      <Shell size={[1.8, .018, .022]} at={[-.455, .81, -.631]} color={brass} metalness={.66} />
      <Shell size={[.14, .025, .022]} at={[.806, .884, .638]} color={brass} />
      <mesh position={[-.469, 1.116, .637]}>
        <planeGeometry args={[.93, .464]} />
        <meshBasicMaterial map={logo} alphaTest={.08} transparent toneMapped={false} />
      </mesh>
      <group ref={door} position={[cargoRear, .58, .571]}>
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
            <meshStandardMaterial color="#161b20" roughness={.85} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[.205, .205, .173, 32]} />
            <meshStandardMaterial color="#70808c" roughness={.31} metalness={.78} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[.073, .073, .177, 16]} />
            <meshStandardMaterial color="#223443" metalness={.61} />
          </mesh>
          <mesh position={[0, 0, Math.sign(z) * .089]}>
            <torusGeometry args={[.17, .011, 8, 28]} />
            <meshStandardMaterial color="#a5a9a9" roughness={.26} metalness={.68} />
          </mesh>
          {[0, 1, 2, 3, 4].map((spoke) => (
            <group key={spoke} rotation={[0, 0, spoke * Math.PI * .4]}>
              <Shell size={[.13, .035, .009]} at={[.121, 0, Math.sign(z) * .090]} radius={.004}
                color="#2b3640" metalness={.60} />
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

