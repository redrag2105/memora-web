import { useLoader } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { CatmullRomCurve3, Mesh, MeshStandardMaterial, Path, Shape, SRGBColorSpace, TextureLoader, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { prepareRingModelScene } from "@/components/3d/prepare-ring-model";
import type { PortalIndex } from "./gateway-portals";

type Vector = [number, number, number];
const stone = "#ece7de";
const pearl = "#f6f2e9";
const brass = "#a98b5e";
const limestone = "#e1d7c6";
const ink = "#344751";
const gatewayPortals = [{ id: 0, x: -3.55 }, { id: 1, x: 3.55 }] as const;
const left = gatewayPortals[0].x;
const right = gatewayPortals[1].x;

function wallOpening(path: Path | Shape, x: number, width: number, height: number, arch: boolean, bottom = 0) {
  const half = width / 2;
  const curve = arch ? half : .44;
  path.moveTo(x - half, bottom);
  path.lineTo(x - half, height - curve);
  if (arch) path.absarc(x, height - curve, half, Math.PI, 0, true);
  else {
    path.quadraticCurveTo(x - half, height, x - half + curve, height);
    path.lineTo(x + half - curve, height);
    path.quadraticCurveTo(x + half, height, x + half, height - curve);
  }
  path.lineTo(x + half, bottom);
  path.closePath();
}

function thresholdFrame(arch: boolean) {
  const border = new Shape();
  wallOpening(border, 0, 4.78, 4.72, arch);
  const opening = new Path();
  wallOpening(opening, 0, 4.45, 4.55, arch, .02);
  border.holes.push(opening);
  return border;
}

const facade = new Shape();
facade.moveTo(-9, 0); facade.lineTo(9, 0); facade.lineTo(9, 6.15); facade.lineTo(-9, 6.15); facade.closePath();
const doors = gatewayPortals.map(({ id, x }) => {
  const hole = new Path();
  wallOpening(hole, x, 4.5, 4.57, id === 0, .015);
  facade.holes.push(hole);
  return thresholdFrame(id === 0);
});
const partition = { depth: .72, bevelEnabled: false, curveSegments: 28 };
const trim = { depth: .11, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2, curveSegments: 24 };

function Volume({ at, size, color = stone, metal = false, casts = false, receives = false }: {
  at: Vector; size: Vector; color?: string; metal?: boolean; casts?: boolean; receives?: boolean;
}) {
  return <mesh position={at} castShadow={casts} receiveShadow={receives}>
    <boxGeometry args={size} />
    {metal ? <meshStandardMaterial color={color} roughness={.42} metalness={.58} /> : <meshLambertMaterial color={color} />}
  </mesh>;
}

function RingExhibit({ url, shade, turn }: { url: string; shade: string; turn: number }) {
  const source = useLoader(GLTFLoader, url);
  const ring = useMemo(() => {
    const clone = prepareRingModelScene(source.scene, { preview: true, bandScale: .78 });
    clone.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      if (node.name.startsWith("GEMSTONE") || node.name === "ENGRAVE_SURFACE") { node.visible = false; return; }
      for (const material of [node.material].flat()) if (material instanceof MeshStandardMaterial) {
        material.color.set(shade);
        material.metalness = .84;
        material.roughness = .31;
      }
    });
    return clone;
  }, [source, shade]);
  useEffect(() => () => ring.traverse((node) => {
    if (node instanceof Mesh) { node.geometry.dispose(); [node.material].flat().forEach((material) => material.dispose()); }
  }), [ring]);
  return <group position={[0, 1.24, 0]} rotation={[.31, turn, -.2]}><primitive object={ring} /></group>;
}

function JewelryCase({ at, signet }: { at: Vector; signet?: boolean }) {
  return <group position={at}>
    <Volume at={[0, .4, 0]} size={[1.22, .8, 1.05]} color={limestone} casts />
    <Volume at={[0, .81, 0]} size={[1.28, .065, 1.12]} color={brass} metal />
    <Volume at={[0, .91, 0]} size={[1.02, .14, .86]} color={ink} />
    <RingExhibit url={signet ? "/showcase/atelier/house-signet.glb" : "/showcase/atelier/house-bar.glb"} shade={signet ? "#e3bf77" : "#cbd2d8"} turn={signet ? -.32 : .42} />
    <mesh position={[0, 1.26, 0]}>
      <boxGeometry args={[1.23, .85, 1.04]} />
      <meshPhysicalMaterial color="#a8b9b8" metalness={.13} roughness={.12} transparent opacity={.105} depthWrite={false} />
    </mesh>
    <Volume at={[0, 1.68, .53]} size={[1.24, .022, .022]} color={brass} metal />
    <Volume at={[-.62, 1.26, .53]} size={[.022, .85, .022]} color={brass} metal />
    <Volume at={[.62, 1.26, .53]} size={[.022, .85, .022]} color={brass} metal />
  </group>;
}

const ribbon = new CatmullRomCurve3([
  new Vector3(-.32, .12, .1), new Vector3(-.44, .57, 0), new Vector3(-.1, .91, -.14),
  new Vector3(.48, .71, 0), new Vector3(.42, .28, .18), new Vector3(.02, .22, .3),
]);

function DesignBench() {
  const sketch = useLoader(TextureLoader, "/showcase/atelier/original-sketch.webp");
  return <group position={[right + 1.68, 0, -3.1]} rotation={[0, -.31, 0]}>
    <RoundedBox args={[1.52, .94, .94]} radius={.12} smoothness={2} position={[0, .47, 0]}>
      <meshStandardMaterial color="#776450" roughness={.62} />
    </RoundedBox>
    <Volume at={[0, .95, 0]} size={[1.72, .1, 1.07]} color={pearl} />
    <mesh position={[-.19, 1.012, .12]} rotation={[-Math.PI / 2, 0, .15]}>
      <planeGeometry args={[.81, .66]} />
      <meshStandardMaterial map={sketch} map-colorSpace={SRGBColorSpace} roughness={.86} />
    </mesh>
    <mesh position={[.46, 1, -.19]}>
      <tubeGeometry args={[ribbon, 28, .057, 8, false]} />
      <meshStandardMaterial color="#d4b17a" metalness={.72} roughness={.35} />
    </mesh>
    {[-.19, .08, .31].map((x, index) => <mesh key={x} position={[x, 1.05, -.32]} rotation={[.2, index, .2]}>
      <icosahedronGeometry args={[.075, 0]} />
      <meshStandardMaterial color={["#92abae", "#c9a0a1", "#e8e2ce"][index]} metalness={.31} roughness={.22} />
    </mesh>)}
  </group>;
}

export function BoutiqueEnvironment({ active }: { active?: PortalIndex }) {
  return <>
    <Volume at={[0, -.13, 6]} size={[18, .24, 42]} color="#e2ddd2" receives />
    <Volume at={[0, 6.13, 1]} size={[18, .22, 32]} color={pearl} />
    <Volume at={[0, 3, -13]} size={[18, 6, .2]} color="#d6d9d3" />
    <Volume at={[0, 5.58, 1.78]} size={[18, .6, 1.75]} color="#dcd4c6" />
    <Volume at={[0, 5.26, 2.28]} size={[16.9, .045, .12]} color="#f8eacd" />
    {[-4.63, 4.63].map((x) => <group key={x}>
      <Volume at={[x, 2.71, 2.2]} size={[.39, 5.42, .49]} color={limestone} casts />
      <Volume at={[x * .957, 2.71, 2.45]} size={[.028, 5.32, .038]} color={brass} metal />
    </group>)}
    {[-8.9, 8.9].map((x) => <group key={x}>
      <Volume at={[x, 3, 1]} size={[.19, 6, 29]} color={stone} />
      <Volume at={[x * .992, .12, 1]} size={[.13, .24, 29]} color={brass} metal />
    </group>)}
    <mesh position={[0, 0, -.66]} receiveShadow><extrudeGeometry args={[facade, partition]} /><meshLambertMaterial color={pearl} /></mesh>
    <Volume at={[0, 3, -6.8]} size={[.22, 6, 12.4]} color={limestone} />
    {[-5.95, 0, 5.95].map((x) => <Volume key={x} at={[x, 3, .25]} size={[.16, 6, .3]} color={limestone} />)}
    {[-7, -2, 3, 8].map((z) => <group key={z}>
      <Volume at={[0, .002, z]} size={[17.8, .008, .024]} color="#c8bcac" />
      <Volume at={[0, 5.94, z]} size={[17.65, .28, .21]} color={stone} />
    </group>)}
    {gatewayPortals.map(({ id, x }) => <group key={id} position={[x, 0, .075]}>
      <mesh><extrudeGeometry args={[doors[id], trim]} />
        <meshStandardMaterial color={id === 0 ? brass : "#d0ac78"} roughness={.39} metalness={.62} emissive="#bd9b60" emissiveIntensity={active === id ? .16 : .025} />
      </mesh>
      <Volume at={[0, .009, -.42]} size={[4.34, .016, .07]} color={brass} metal />
      <Volume at={[0, .004, -6.02]} size={[2.24, .012, 10.4]} color={id === 0 ? "#d5d9d1" : "#ded2c0"} receives />
      <Volume at={[id === 0 ? .89 : -.89, 2.88, -12.77]} size={[2.23, 3.05, .13]} color={id === 0 ? "#91a6a2" : "#b79270"} />
      <Volume at={[id === 0 ? .89 : -.89, 2.88, -12.68]} size={[1.95, 2.79, .055]} color={id === 0 ? "#e7ebdf" : "#eee1cb"} />
      <Volume at={[id === 0 ? -1.9 : 1.9, 2.72, -7.7]} size={[.2, 5.44, 4.2]} color={id === 0 ? "#d2dad6" : "#e3d2ba"} />
      <pointLight position={[0, 4.8, -4.2]} intensity={active === id ? 33 : 22} distance={9} color={id === 0 ? "#ffecd8" : "#ffe5c8"} />
    </group>)}
    <JewelryCase at={[left - 1.78, 0, -2.25]} signet />
    <JewelryCase at={[left + 1.53, 0, -5.85]} />
    <DesignBench />
    <Volume at={[right - 1.75, .42, -6.8]} size={[1.35, .84, 2.7]} color="#ad977f" />
    <Volume at={[right - 1.75, .86, -6.8]} size={[1.52, .065, 2.78]} color={pearl} />
  </>;
}
