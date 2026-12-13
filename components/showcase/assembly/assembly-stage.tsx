"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Box3, CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3, type Group } from "three";
import type { AssemblyModels } from "./assembly-models";
import { RingBox, AssemblyVehicle } from "./assembly-props";
import { assemblyCues as cues, assemblyNote, type AssemblyNote } from "./assembly-score";
import { boxInteriorCeiling, boxRingAngle, boxRingScale, cargoBoxScale, cargoDepth, cargoFloor, cargoRear, fitSeat } from "./assembly-blocking";

export type ScreenFootprint = { left: number; right: number; top: number; bottom: number };

export type AssemblyFrame = {
  progress: number;
  scroll: number;
  invalidate?: () => void;
  readout?: (note?: AssemblyNote, x?: number, y?: number, bounds?: ScreenFootprint) => void;
};

type AssemblyLab = Window & { memoraAssemblyLighting?: "warm" | "neutral" | "glacier"; memoraAssemblyInspect?: boolean };

const mix = MathUtils.lerp;
const between = (p: number, start: number, end: number) => MathUtils.clamp((p - start) / (end - start), 0, 1);
const ease = (p: number, start: number, end: number) => {
  const t = between(p, start, end);
  return t * t * (3 - 2 * t);
};
const vanAt = new Vector3(1.72, 0, -.40);
const road = new CatmullRomCurve3([
  vanAt, new Vector3(2.5, 0, -.40), new Vector3(4.65, 0, .19), new Vector3(7.4, 0, 1.12), new Vector3(13.2, 0, 2.55),
]);
const entrance = new Vector3(7.6, 0, -.40);
const focus = new Vector3(), sight = new Vector3(), world = new Vector3(), direction = new Vector3();
const up = new Vector3(0, 1, 0);
const corner = new Vector3();
const boxFootprint = new Box3(new Vector3(-1.05, 0, -1.02), new Vector3(1.05, .965, 1.02));
const openBoxFootprint = new Box3(new Vector3(-1.05, 0, -1.6), new Vector3(1.05, 2.27, 1.02));
const vanFootprint = new Box3(new Vector3(-1.66, 0, -.71), new Vector3(1.65, 1.57, .71));
const doorFootprint = new Box3(new Vector3(-.112, -.02, -1.16), new Vector3(.025, .89, .02));
const projection: ScreenFootprint = { left: 0, right: 0, top: 0, bottom: 0 };
const jewelryLighting = {
  glacier: { backdrop: "#786f69", key: "#fff3df", fill: "#dce8fa", keyIntensity: 4.4, fillIntensity: 2.3 },
  neutral: { backdrop: "#878787", key: "#fffaf3", fill: "#eaeff3", keyIntensity: 4.0, fillIntensity: 2.7 },
  warm: { backdrop: "#9c7860", key: "#ffebcc", fill: "#f3e4d3", keyIntensity: 4.5, fillIntensity: 1.7 },
};

function projectFootprint(object: Group, bounds: Box3, camera: PerspectiveCamera, width: number, height: number) {
  const { min, max } = bounds;
  object.updateWorldMatrix(true, false);
  for (let index = 0; index < 8; index += 1) {
    corner.set(index & 1 ? min.x : max.x, index & 2 ? min.y : max.y, index & 4 ? min.z : max.z);
    expandProjection(corner.applyMatrix4(object.matrixWorld).project(camera), width, height);
  }
}

function expandProjection(point: Vector3, width: number, height: number) {
  const x = (point.x + 1) * width / 2, y = (1 - point.y) * height / 2;
  projection.left = Math.min(projection.left, x);
  projection.top = Math.min(projection.top, y);
  projection.right = Math.max(projection.right, x);
  projection.bottom = Math.max(projection.bottom, y);
}

function projectRing(ring: AssemblyModels["signet"], camera: PerspectiveCamera, width: number, height: number) {
  ring.group.updateWorldMatrix(true, false);
  for (const point of ring.silhouette) {
    expandProjection(corner.copy(point).applyMatrix4(ring.group.matrixWorld).project(camera), width, height);
  }
}
function tracePose(ring: AssemblyModels["signet"], p: number, draw: number, approach: number, contact: number, finish: number, wave = false) {
  const { source, relief } = ring;
  const inFlight = p > draw && p < finish;
  const reveal = ease(p, contact, finish);
  source.mesh.visible = inFlight;
  const descent = ease(p, approach, contact);
  source.mesh.position.copy(source.center).addScaledVector(source.normal, mix(wave ? .38 : .59, .007, descent));
  if (wave) source.mesh.position.x -= .28 * (1 - descent);
  source.mesh.material.uniforms.edge.value = mix(source.left, source.right + .03, ease(p, draw, approach));
  source.mesh.material.uniforms.strength.value = 1 - reveal;
  relief.reveal(mix(source.left, source.right + .027, reveal), wave ? .28 : .24);
}

function SoftShadow({ shadow }: { shadow: RefObject<Group | null> }) {
  const uniforms = useMemo(() => ({ opacity: { value: .33 } }), []);
  return (
    <group ref={shadow}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <shaderMaterial transparent depthWrite={false} uniforms={uniforms}
          vertexShader="varying vec2 p; void main(){p=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}"
          fragmentShader="varying vec2 p;uniform float opacity;void main(){float r=dot(p,p);gl_FragColor=vec4(.22,.205,.20,exp(-3.2*r)*(1.0-smoothstep(.68,1.0,r))*opacity);}" />
      </mesh>
    </group>
  );
}

function Sculpture({ frame, models, ready, onInvalidate }: {
  frame: RefObject<AssemblyFrame>; models: AssemblyModels; ready: () => void; onInvalidate: (invalidate?: () => void) => void;
}) {
  const lightingName = process.env.NODE_ENV === "development" ? (window as AssemblyLab).memoraAssemblyLighting : undefined;
  const lighting = lightingName === "neutral" || lightingName === "warm" ? jewelryLighting[lightingName] : jewelryLighting.glacier;
  const objects = useRef(models);
  const seat = useMemo(() => fitSeat(models.signet.bounds), [models]);
  const signetShadow = useRef<Group>(null), secondShadow = useRef<Group>(null);
  const box = useRef<Group>(null), lid = useRef<Group>(null), van = useRef<Group>(null), door = useRef<Group>(null);
  const wheels = useRef<(Group | null)[]>([]);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    onInvalidate(invalidate);
    return () => onInvalidate();
  }, [onInvalidate, invalidate]);
  const readyFrame = useRef<number | null>(null);
  useEffect(() => () => {
    if (readyFrame.current !== null) cancelAnimationFrame(readyFrame.current);
    readyFrame.current = null;
  }, []);

  useFrame(({ camera, size, gl }) => {
    if (!box.current || !lid.current || !van.current || !door.current || !(camera instanceof PerspectiveCamera)) return;
    const { signet, bar } = objects.current;
    const p = frame.current.progress, mobile = size.width <= 720;
    const turn = ease(p, .02, .23);
    const engrave = ease(p, .26, .40);
    const second = ease(p, .474, .525);
    const pair = ease(p, .573, .642);
    const usher = ease(p, .682, .727);
    const lower = ease(p, .719, cues["ring-placement"]);
    const pack = ease(p, .784, .831);
    const vanEntry = ease(p, .831, .853);
    const dock = ease(p, .835, .855);
    const liftBox = ease(p, .855, .864);
    const load = ease(p, .864, cues["cargo-loaded"]);
    const departure = between(p, cues["vehicle-depart"], .937);
    const leave = departure * departure;
    const out = ease(p, .641, .711);
    const stoneRoom = ease(p, .084, .142) * (1 - ease(p, .249, .289));

    signet.group.rotation.set(mix(mix(.23, .49, engrave), boxRingAngle, usher), mix(-.29, -.48, turn) * (1 - usher), mix(-.15, .055, turn) * (1 - usher));
    signet.group.scale.setScalar(mix(1 - .10 * second, boxRingScale, usher));
    const boxHeading = mix(-.16, 0, ease(p, .813, .854));
    const seatWorld = world.copy(seat.anchor).applyAxisAngle(up, boxHeading);
    signet.group.position.set(
      mix(mobile ? -.64 * second - .18 * pair : -1.14 * second - .29 * pair + .61 * out, boxX(p) + seatWorld.x, usher),
      mix(.03 + .10 * engrave + (mobile ? .69 : .22) * second, boxY(p) + seatWorld.y + .70 * (1 - lower), usher),
      mix(-.49 * second + pair * .12, .09 + seatWorld.z, usher),
    );
    signet.group.rotation.order = "YXZ";
    signet.group.rotation.y += boxHeading * usher;
    // Keep the actual ring visible through the complete lid sweep.
    signet.group.visible = p <= cues["box-close"];
    const stone = signet.stone;
    if (stone) {
      stone.stone.visible = p > .10;
      stone.stone.position.copy(stone.seat);
      const contact = between(p, .124, cues["stone-seat"]);
      stone.stone.position.y += .76 * (1 - contact) ** 2.65 / stone.scale;
    }

    bar.group.visible = p > .469 && p < .732;
    bar.group.position.set(mix(3.65, mobile ? .63 : 1.15, second) + .18 * pair + 4.60 * out,
      mix(.22, mobile ? -.60 : -.02, second) + out * .34, .36 + pair * .15 - out * .69);
    bar.group.rotation.set(.49 - .14 * pair, .32 - .48 * second + .52 * pair, .13 - .09 * second);
    bar.group.scale.setScalar(mix(.89, .82, pair));

    tracePose(signet, p, .291, .371, cues["fingerprint-transfer"], cues["fingerprint-finished"]);
    tracePose(bar, p, .495, .531, cues["soundwave-transfer"], .585, true);

    const packaging = box.current;
    packaging.visible = p >= .646 && p < .937;
    const boxScale = mix(1, cargoBoxScale, pack);
    lid.current.rotation.x = -1.94 * ease(p, .655, .695) * (1 - ease(p, .77, cues["box-close"]));
    const vanObject = van.current;
    vanObject.visible = p > .828 && p < .937;
    vanObject.position.copy(road.getPointAt(leave, world)).lerp(entrance, 1 - vanEntry);
    road.getTangentAt(leave, direction);
    vanObject.rotation.y = -Math.atan2(direction.z, direction.x) * ease(p, .894, .923);
    const wheelDistance = entrance.distanceTo(vanAt) * vanEntry + road.getLength() * leave;
    wheels.current.forEach((wheel) => { if (wheel) wheel.rotation.z = (entrance.distanceTo(vanAt) * vanEntry * 2 - wheelDistance) / .322; });
    door.current.rotation.y = 2.08 * ease(p, .852, .862) * (1 - ease(p, .879, .894));
    const approachX = cargoRear - .60;
    if (p < .864) {
      packaging.position.set(mix(boxX(p), vanAt.x + approachX, dock), mix(mix(boxY(p), .015, dock), cargoFloor, liftBox), mix(.09, vanAt.z, dock));
      packaging.rotation.y = boxHeading;
    } else {
      world.set(mix(approachX, cargoDepth, load), cargoFloor, 0).applyAxisAngle(up, vanObject.rotation.y);
      packaging.position.copy(vanObject.position).add(world);
      packaging.rotation.y = vanObject.rotation.y;
    }
    packaging.scale.setScalar(boxScale);

    const depth = mix(5.3, 6.0, pack);
    const boxReveal = ease(p, .650, .725);
    const closedBox = ease(p, .772, .813) * (1 - vanEntry);
    const wide = .77 * second * (1 - out) + .90 * boxReveal * (1 - pack) + 1.55 * pack + .28 * ease(p, .884, .928);
    const macro = ease(p, .307, .415) * (1 - ease(p, .451, .493));
    const cargoAngle = ease(p, .831, .858) * (1 - ease(p, .885, .931));
    const viewSpan = mobile ? (3.19 + wide - .36 * macro - .41 * stoneRoom + .30 * cargoAngle) / (size.width / size.height)
      : 3.69 + wide - .67 * macro - .38 * stoneRoom;
    focus.set(
      -.045 + .08 * second + .43 * boxReveal + .31 * vanEntry - .43 * cargoAngle + .62 * leave,
      .10 + .20 * engrave + .40 * macro + .46 * boxReveal - .54 * closedBox - .06 * vanEntry + .49 * stoneRoom,
      .05 - .35 * boxReveal,
    );
    sight.set(1.55 - .72 * engrave - 1.88 * vanEntry - 3.65 * cargoAngle,
      2.18 + 1.68 * engrave + .80 * macro + .41 * stoneRoom - 1.68 * vanEntry, 5.0).setLength(depth);
    camera.position.copy(focus).add(sight);
    camera.lookAt(focus);
    camera.fov = MathUtils.radToDeg(2 * Math.atan(viewSpan / (2 * depth)));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    if (signetShadow.current) {
      signetShadow.current.visible = p < .94;
      const object = p < .682 ? signet.group : packaging;
      signetShadow.current.position.set(object.position.x, p < .682 ? -1.12 : Math.min(-.012, object.position.y - .012), object.position.z);
      signetShadow.current.scale.set(mix(3.3, 2.9, boxReveal), 1, 2.1);
    }
    if (secondShadow.current) {
      secondShadow.current.visible = bar.group.visible || vanObject.visible;
      const object = p < .8 ? bar.group : vanObject;
      secondShadow.current.position.set(object.position.x, p < .8 ? -1.11 : -.029, object.position.z);
      secondShadow.current.scale.set(p < .8 ? 2.5 : 4.4, 1, p < .8 ? 1.8 : 2.45);
    }

    const note = assemblyNote(frame.current.scroll);
    if (note) {
      let subject = signet.group, bounds = signet.bounds;
      switch (note.id) {
        case "blank":
          signet.group.localToWorld(world.set(signet.bounds.min.x + .14, -.34, .13));
          break;
        case "stone":
          if (stone) stone.anchor.getWorldPosition(world);
          break;
        case "fingerprint":
          signet.group.localToWorld(world.copy(signet.source.center));
          break;
        case "soundwave":
          subject = bar.group;
          bounds = bar.bounds;
          bar.group.localToWorld(world.copy(bar.source.center));
          break;
        case "ring-seat":
          subject = packaging;
          bounds = openBoxFootprint;
          signet.group.getWorldPosition(world);
          break;
        case "latch":
          subject = packaging;
          bounds = boxFootprint;
          packaging.localToWorld(world.set(0, .38, .99));
          break;
        case "cargo":
          subject = vanObject;
          bounds = vanFootprint;
          vanObject.localToWorld(world.set(-1.56, .70, .12));
          break;
        case "departure":
          subject = vanObject;
          bounds = vanFootprint;
          vanObject.localToWorld(world.set(-.85, .47, .69));
          break;
      }
      world.project(camera);
      projection.left = projection.top = Infinity;
      projection.right = projection.bottom = -Infinity;
      if (subject === signet.group || subject === bar.group) {
        projectRing(signet, camera, size.width, size.height);
        if (subject === bar.group) projectRing(bar, camera, size.width, size.height);
      } else projectFootprint(subject, bounds, camera, size.width, size.height);
      if (note.id === "cargo") projectFootprint(door.current, doorFootprint, camera, size.width, size.height);
      frame.current.readout?.(note, (world.x + 1) * size.width / 2, (1 - world.y) * size.height / 2, projection);
    } else {
      frame.current.readout?.();
    }
    if (readyFrame.current === null) readyFrame.current = requestAnimationFrame(ready);
    if (process.env.NODE_ENV === "development" && (window as AssemblyLab).memoraAssemblyInspect) {
      gl.domElement.dataset.assemblyInspection = JSON.stringify({
        stoneLift: stone && (stone.stone.position.y - stone.seat.y) * stone.scale,
        seatClearance: boxInteriorCeiling - seat.bounds.max.y,
        lidAngle: lid.current.rotation.x,
        boxVisible: packaging.visible,
        vanVisible: vanObject.visible,
        cargo: load,
        doorAngle: door.current.rotation.y,
        wheelTravel: wheelDistance,
        departure: leave,
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        textures: gl.info.memory.textures,
      });
    }
  });

  return (
    <>
      <Environment resolution={128} frames={1}>
        <color attach="background" args={[lighting.backdrop]} />
        <Lightformer form="rect" intensity={lighting.keyIntensity} color={lighting.key} position={[1, 4, 3]} rotation={[Math.PI / 3, 0, -.25]} scale={[5.5, 2.5, 1]} />
        <Lightformer form="rect" intensity={lighting.fillIntensity} color={lighting.fill} position={[-3, 2, -2]} rotation={[0, -.95, -.25]} scale={[3.4, 6, 1]} />
        <Lightformer form="rect" intensity={2.8} color="#fff8ee" position={[2, 1, -4]} rotation={[0, .4, 0]} scale={[6.5, .82, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#f0d5b3" position={[1, -2, 1]} rotation={[-Math.PI / 2, 0, 0]} scale={[6, 4, 1]} />
      </Environment>
      <hemisphereLight args={["#faf3e7", "#c0abb0", .9]} />
      <directionalLight position={[3, 5, 4]} intensity={1.42} color="#fff6e1" />
      <SoftShadow shadow={signetShadow} />
      <SoftShadow shadow={secondShadow} />
      <primitive object={models.signet.group} dispose={null} />
      <primitive object={models.bar.group} dispose={null} />
      <RingBox box={box} lid={lid} />
      <AssemblyVehicle van={van} door={door} wheels={wheels} />
    </>
  );
}

const boxX = (p: number) => .54 + .71 * (1 - ease(p, .646, .704)) - .16 * ease(p, .813, .839);
const boxY = (p: number) => mix(-2.9, -.25, ease(p, .646, .711)) + .10 * ease(p, .816, .84);

function WebglStatus({ failed }: { failed: () => void }) {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", failed);
    return () => canvas.removeEventListener("webglcontextlost", failed);
  }, [failed, gl]);
  return null;
}

export default function AssemblyStage({ frame, models, ready, failed, onInvalidate }: {
  frame: RefObject<AssemblyFrame>; models: AssemblyModels; ready: () => void; failed: () => void;
  onInvalidate: (invalidate?: () => void) => void;
}) {
  return (
    <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ near: .1, far: 38 }}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      onCreated={({ gl }) => { gl.setClearColor(0, 0); }}>
      <WebglStatus failed={failed} />
      <Suspense fallback={null}><Sculpture frame={frame} models={models} ready={ready} onInvalidate={onInvalidate} /></Suspense>
    </Canvas>
  );
}
