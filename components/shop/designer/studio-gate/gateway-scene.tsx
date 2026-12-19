"use client";

import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { CatmullRomCurve3, Color, MathUtils, Path, Shape, SRGBColorSpace, TextureLoader, Vector3 } from "three";
import { passageDuration, type Passage, type PortalIndex } from "./use-gateway-passage";

const centers = [-3.85, 3.85] as const;
const ivory = "#e8decc";
const pearl = "#f8f4eb";
const champagne = "#c9af81";
const catalogRing = "/showcase/atelier/yellow-signet.webp";

function arch(path: Path | Shape, x: number, width: number, height: number, bottom = 0) {
  const radius = width / 2;
  const shoulder = height - radius;
  path.moveTo(x - radius, bottom);
  path.lineTo(x - radius, shoulder);
  path.absarc(x, shoulder, radius, Math.PI, 0, true);
  path.lineTo(x + radius, bottom);
  path.closePath();
}

function frame(width: number, height: number, inset: number) {
  const shape = new Shape();
  arch(shape, 0, width, height);
  const opening = new Path();
  arch(opening, 0, width - inset * 2, height - inset, .025);
  shape.holes.push(opening);
  return shape;
}

const facade = new Shape();
facade.moveTo(-11, 0); facade.lineTo(-11, 6.2); facade.lineTo(11, 6.2); facade.lineTo(11, 0); facade.closePath();
const jamb = frame(4.22, 4.91, .27);
const lip = frame(3.72, 4.65, .07);
const inner = frame(3.55, 4.49, .14);
for (const x of centers) {
  const opening = new Path();
  arch(opening, x, 3.72, 4.65, .02);
  facade.holes.push(opening);
}

function CatalogSignet() {
  const texture = useLoader(TextureLoader, catalogRing);
  return <mesh position={[0, 1.59, -2.18]} rotation={[0, .16, -.12]}>
    <planeGeometry args={[1.73, 1.84]} />
    <meshBasicMaterial map={texture} map-colorSpace={SRGBColorSpace} transparent alphaTest={.012} toneMapped={false} />
  </mesh>;
}

const loops = [
  new CatmullRomCurve3([[-.73, .1, .2], [-.83, .62, -.05], [-.33, 1.32, -.17], [.34, 1.52, .08], [.81, 1.13, .4], [.55, .64, .38], [.04, .46, .28]].map(([x, y, z]) => new Vector3(x, y, z))),
  new CatmullRomCurve3([[.26, .07, .3], [.84, .27, -.05], [.7, .85, -.49], [.23, 1.16, -.55], [-.43, .97, -.32], [-.58, .49, -.19]].map(([x, y, z]) => new Vector3(x, y, z))),
];

function Portal({ index, highlighted }: { index: PortalIndex; highlighted: boolean }) {
  return <group position={[centers[index], 0, 0]}>
    <mesh position={[0, 0, .02]} receiveShadow>
      <extrudeGeometry args={[jamb, { depth: .58, bevelEnabled: true, bevelSize: .045, bevelThickness: .04, bevelSegments: 2, curveSegments: 27 }]} />
      <meshLambertMaterial color={index === 0 ? "#dbcfb8" : pearl} />
    </mesh>
    <mesh position={[0, 0, .64]}>
      <extrudeGeometry args={[lip, { depth: .07, bevelEnabled: false, curveSegments: 27 }]} />
      <meshStandardMaterial color={champagne} metalness={.57} roughness={.36} emissive={champagne} emissiveIntensity={highlighted ? .12 : .02} />
    </mesh>
    <mesh position={[0, 0, -1.45]} receiveShadow>
      <extrudeGeometry args={[inner, { depth: .18, bevelEnabled: false, curveSegments: 26 }]} />
      <meshLambertMaterial color={index === 0 ? "#d0c1a7" : "#e0d7c7"} />
    </mesh>
    <mesh position={[0, 2.55, -4.35]} receiveShadow>
      <boxGeometry args={[4.6, 5.1, .15]} />
      <meshLambertMaterial color={index === 0 ? "#cbb58f" : "#ebe1d2"} />
    </mesh>
    {[-1.98, 1.98].map((x) => <mesh key={x} position={[x, 2.52, -2.26]}>
      <boxGeometry args={[.16, 5.04, 4.15]} />
      <meshLambertMaterial color={index === 0 ? "#c8b799" : "#ded6c6"} />
    </mesh>)}
    <mesh position={[0, 4.85, -2.32]}>
      <boxGeometry args={[4, .18, 4.3]} /><meshLambertMaterial color={ivory} />
    </mesh>
    <mesh position={[0, .11, -.83]} receiveShadow>
      <boxGeometry args={[3.46, .22, 2.98]} />
      <meshLambertMaterial color={ivory} />
    </mesh>
    <mesh position={[0, .45, -2.43]} castShadow receiveShadow>
      <cylinderGeometry args={[.88, 1, .48, 48]} />
      <meshLambertMaterial color={pearl} />
    </mesh>
    <mesh position={[0, .705, -2.43]} receiveShadow>
      <cylinderGeometry args={[.89, .89, .045, 48]} />
      <meshStandardMaterial color={champagne} metalness={.51} roughness={.47} />
    </mesh>
    {index === 0 ? <CatalogSignet /> : <group position={[0, .75, -2.4]} rotation={[0, -.2, -.1]}>
      {loops.map((curve, i) => <mesh key={i} castShadow>
        <tubeGeometry args={[curve, 48, i === 0 ? .089 : .058, 10, false]} />
        <meshStandardMaterial color={i === 0 ? "#d7c09a" : "#ac9275"} roughness={.36} metalness={.65} />
      </mesh>)}
      <mesh position={[-.32, .12, .13]} castShadow><sphereGeometry args={[.205, 24, 14]} />
        <meshPhysicalMaterial color="#f9efe0" roughness={.32} clearcoat={.25} />
      </mesh>
    </group>}
    <pointLight position={[0, 3.65, -1.98]} color="#fff4e0" intensity={highlighted ? 9 : 6} distance={5} decay={2} />
  </group>;
}

function CameraPassage({ active, passage, onReady, onFailure }: {
  active?: PortalIndex; passage?: Passage; onReady: () => void; onFailure: () => void;
}) {
  const { camera, invalidate, gl, size } = useThree();
  const destination = useMemo(() => new Vector3(), []);
  const target = useMemo(() => new Vector3(), []);
  const reported = useRef(false);
  const readyFrame = useRef(0);
  const restZ = 8.28 / (Math.tan(MathUtils.degToRad(15)) * (size.width / Math.max(1, size.height)));
  useEffect(() => {
    const lost = () => onFailure();
    gl.domElement.addEventListener("webglcontextlost", lost);
    invalidate();
    return () => {
      cancelAnimationFrame(readyFrame.current);
      gl.domElement.removeEventListener("webglcontextlost", lost);
    };
  }, [gl, invalidate, onFailure]);
  useFrame((_, delta) => {
    if (passage) {
      const progress = MathUtils.clamp((performance.now() - passage.started) / passageDuration, 0, 1);
      const eased = MathUtils.smootherstep(progress, 0, 1);
      const x = centers[passage.portal];
      camera.position.set(MathUtils.lerp(.18, x * .97, eased), MathUtils.lerp(3.12, 2.14, eased), MathUtils.lerp(restZ, -1.45, eased));
      target.set(MathUtils.lerp(0, x, MathUtils.smoothstep(progress, 0, .76)), MathUtils.lerp(2.55, 2.18, eased), MathUtils.lerp(0, -4.35, eased));
      if (progress < 1) invalidate();
    } else {
      const offset = active === undefined ? 0 : centers[active] * .025;
      destination.set(.18 + offset, 3.12, restZ);
      if (!reported.current) camera.position.copy(destination);
      else camera.position.lerp(destination, 1 - Math.exp(-16 * Math.min(delta, .05)));
      target.set((camera.position.x - .18) * 1.8, 2.55, 0);
      if (camera.position.distanceToSquared(destination) > .00001) invalidate();
    }
    camera.lookAt(target);
    if (!reported.current) {
      reported.current = true;
      readyFrame.current = requestAnimationFrame(onReady);
    }
  });
  return null;
}

export function GatewayScene({ active, passage, onReady, onFailure }: Parameters<typeof CameraPassage>[0]) {
  return <Canvas camera={{ fov: 30, near: .08, far: 45 }} frameloop="demand" dpr={passage ? .72 : [1, 1.2]} shadows="soft"
    onCreated={({ gl }) => { gl.setClearColor(new Color(pearl)); }}>
    <hemisphereLight args={["#fff8e7", "#a89581", 1.37]} />
    <Environment resolution={64} frames={1}>
      <color attach="background" args={["#b9a992"]} />
      <Lightformer intensity={3.2} position={[-3, 5, 3]} scale={[5, 4, 1]} target={[0, 1, 0]} />
      <Lightformer intensity={1.9} position={[4, 3, -3]} scale={[2, 5, 1]} target={[0, 1, 0]} />
    </Environment>
    <mesh position={[0, -.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[34, 30]} /><meshLambertMaterial color={ivory} />
    </mesh>
    <mesh position={[0, 0, -.7]} castShadow receiveShadow>
      <extrudeGeometry args={[facade, { depth: .74, bevelEnabled: false, curveSegments: 28 }]} />
      <meshLambertMaterial color={ivory} />
    </mesh>
    {[-6.6, 0, 6.6].map((x) => <mesh key={x} position={[x, 3, .075]} receiveShadow>
      <boxGeometry args={[.105, 6, .1]} /><meshLambertMaterial color="#d3c6b0" />
    </mesh>)}
    <Suspense fallback={null}>
      <directionalLight position={[-4.7, 8, 4.6]} color="#fff0d9" intensity={1.85} castShadow shadow-mapSize={[768, 768]}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-normalBias={.045}
        shadow-autoUpdate={false} shadow-needsUpdate />
      <Portal index={0} highlighted={active === 0} />
      <Portal index={1} highlighted={active === 1} />
      <CameraPassage active={active} passage={passage} onReady={onReady} onFailure={onFailure} />
    </Suspense>
  </Canvas>;
}
