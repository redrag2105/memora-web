"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Box3, CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3, type Group, type Mesh, type PlaneGeometry, type ShaderMaterial } from "three";
import type { AssemblyModels } from "./assembly-models";
import { RingBox, AssemblyVehicle } from "./assembly-props";
import { assemblyCues as cues, stackedAssembly, assemblyNote, assemblyTrace, type AssemblyNote, type AssemblyTrace } from "./assembly-score";
import { boxInteriorCeiling, boxRingAngle, boxRingScale, boxSize, cargoApproach, cargoBoxScale, cargoClearances, cargoDepth, cargoDoorOpen, cargoFloor, fitSeat, seatElevation } from "./assembly-blocking";
import { positionAssemblyCamera } from "./assembly-camera";

export type ScreenFootprint = { left: number; right: number; top: number; bottom: number };
/** Screen corners of the floating source: top left, top right, bottom left, bottom right, as x, y pairs. */
export type ScreenQuad = Float64Array;

export type AssemblyFrame = {
  progress: number;
  scroll: number;
  invalidate?: () => void;
  readout?: (note?: AssemblyNote, bounds?: ScreenFootprint, companion?: ScreenFootprint) => void;
  /** The active sample trace, the projected floating source it lands on, and the rings to keep clear. */
  trace?: (trace?: AssemblyTrace, target?: ScreenQuad, subject?: ScreenFootprint, companion?: ScreenFootprint) => void;
};

type AssemblyLab = Window & { memoraAssemblyLighting?: "warm" | "neutral" | "glacier"; memoraAssemblyInspect?: boolean };

const mix = MathUtils.lerp;
const between = (p: number, start: number, end: number) => MathUtils.clamp((p - start) / (end - start), 0, 1);
const ease = (p: number, start: number, end: number) => {
  const t = between(p, start, end);
  return t * t * (3 - 2 * t);
};
const vanAt = new Vector3(2.72, 0, -.40);
const road = new CatmullRomCurve3([
  vanAt, new Vector3(3.5, 0, -.40), new Vector3(5.65, 0, .19), new Vector3(8.4, 0, 1.12), new Vector3(14.2, 0, 2.55),
]);
const entrance = new Vector3(11.1, 0, -.40);
const roadLength = road.getLength(), approachLength = entrance.distanceTo(vanAt);
const geometryClearance = cargoClearances();
const focus = new Vector3(), sight = new Vector3(), world = new Vector3(), direction = new Vector3();
const up = new Vector3(0, 1, 0);
const corner = new Vector3();
const boxFootprint = new Box3(new Vector3(-1.05, 0, -1.02), new Vector3(1.05, .965, 1.02));
const vanFootprint = new Box3(new Vector3(-1.66, 0, -.71), new Vector3(1.65, 1.57, .71));
const doorFootprint = new Box3(new Vector3(-.112, -.02, -.02), new Vector3(.025, .89, 1.16));
const projection: ScreenFootprint = { left: 0, right: 0, top: 0, bottom: 0 };
const companionProjection = { ...projection };
const traceTarget: ScreenQuad = new Float64Array(8), traceSubject = { ...projection }, traceCompanion = { ...projection };
const jewelryLighting = {
  glacier: { backdrop: "#8a827a", key: "#fff3df", fill: "#dce8fa", keyIntensity: 4.4, fillIntensity: 2.3 },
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

function resetProjection() {
  projection.left = projection.top = Infinity;
  projection.right = projection.bottom = -Infinity;
}

function projectRing(ring: AssemblyModels["signet"], camera: PerspectiveCamera, width: number, height: number) {
  ring.group.updateWorldMatrix(true, false);
  for (const point of ring.silhouette) {
    expandProjection(corner.copy(point).applyMatrix4(ring.group.matrixWorld).project(camera), width, height);
  }
}
// The source plane carries the whole sample artwork, so its corners are the artwork's corners.
function projectSource(ring: AssemblyModels["signet"], camera: PerspectiveCamera, width: number, height: number) {
  const { mesh } = ring.source;
  const corners = mesh.geometry.getAttribute("position");
  mesh.updateWorldMatrix(true, false);
  for (let index = 0; index < 4; index += 1) {
    const point = corner.fromBufferAttribute(corners, index).applyMatrix4(mesh.matrixWorld).project(camera);
    traceTarget[index * 2] = (point.x + 1) * width / 2;
    traceTarget[index * 2 + 1] = (1 - point.y) * height / 2;
  }
}

function tracePose(ring: AssemblyModels["signet"], p: number, draw: number, approach: number, contact: number, finish: number, wave = false) {
  const { source, relief } = ring;
  const inFlight = p > draw && p < finish;
  const reveal = ease(p, contact, finish);
  source.mesh.visible = inFlight;
  const descent = MathUtils.smootherstep(p, approach, contact);
  source.mesh.position.copy(source.center).addScaledVector(source.normal, mix(wave ? .38 : .59, .007, descent));
  const drawing = between(p, draw, approach);
  if (wave) {
    source.mesh.position.x -= .21 * (1 - descent);
    source.mesh.rotation.z = -.07 * (1 - descent);
  } else {
    source.mesh.position.z += .13 * (1 - descent);
    source.mesh.rotation.z = .14 * (1 - descent);
  }
  // The flat specimen in the section was already drawn beside the ring. It shrinks onto this
  // floating source while the source fades in whole beneath it, so the trace is drawn once.
  // The luminous ridge recedes at the exact UV frontier of the recessed metal.
  const edge = mix(source.left, source.right + .027, reveal);
  const { uniforms } = source.mesh.material;
  uniforms.edge.value = edge;
  uniforms.burn.value = descent;
  uniforms.strength.value = MathUtils.smoothstep(drawing, .62, 1) * (1 - MathUtils.smoothstep(reveal, .94, 1));
  relief.reveal(edge, wave ? .68 : .76);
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

function shadowOpacity(shadow: Group, opacity: number) {
  const mesh = shadow.children[0] as Mesh<PlaneGeometry, ShaderMaterial>;
  mesh.material.uniforms.opacity.value = opacity;
}

function Sculpture({ frame, models, ready, onInvalidate }: {
  frame: RefObject<AssemblyFrame>; models: AssemblyModels; ready: () => void; onInvalidate: (invalidate?: () => void) => void;
}) {
  const lightingName = process.env.NODE_ENV === "development" ? (window as AssemblyLab).memoraAssemblyLighting : undefined;
  const lighting = lightingName === "neutral" || lightingName === "warm" ? jewelryLighting[lightingName] : jewelryLighting.glacier;
  const objects = useRef(models);
  const seat = useMemo(() => fitSeat(models.signet.bounds), [models]);
  const stoneAngle = useMemo(() => models.signet.stone?.stone.rotation.z ?? 0, [models]);
  const key = useRef<import("three").DirectionalLight>(null);
  const signetShadow = useRef<Group>(null), secondShadow = useRef<Group>(null), seatShadow = useRef<Group>(null);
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
    const p = frame.current.progress, mobile = stackedAssembly(size.width, size.height);
    const turn = ease(p, .02, .142);
    if (key.current) {
      const sweep = ease(p, .04, .24) - ease(p, .378, .455) + ease(p, .518, .596);
      key.current.position.x = mix(-4, 4, sweep);
      key.current.intensity = 1.45 + .85 * Math.sin(Math.PI * sweep);
    }
    const engrave = ease(p, .26, .40);
    const second = ease(p, .474, .525);
    const pair = ease(p, cues["pair-approach"], .642);
    const usher = ease(p, .682, .727);
    const lower = ease(p, .719, cues["ring-placement"]);
    const parkBox = MathUtils.smootherstep(p, .824, .851);
    const vanEntry = ease(p, cues["vehicle-enter"], cues["vehicle-stop"]);
    const dock = ease(p, cues["door-open"], cues["cargo-dock"]);
    const liftBox = ease(p, cues["cargo-lift"], cues["cargo-level"]);
    const load = ease(p, cues["cargo-level"], cues["cargo-loaded"]);
    const departure = between(p, cues["vehicle-depart"], cues["vehicle-clear"]);
    const leave = departure * departure * (2 - departure);
    const out = ease(p, .641, .711);
    const stone = signet.stone;
    if (stone) {
      stone.stone.visible = p > .10;
      stone.stone.position.copy(stone.seat);
      const align = MathUtils.smootherstep(p, .105, .150);
      const descent = MathUtils.smootherstep(p, .147, cues["stone-seat"]);
      stone.stone.position.x += .115 * (1 - align) / stone.scale;
      stone.stone.position.y += .76 * (1 - descent) / stone.scale;
      stone.stone.rotation.z = stoneAngle + .13 * (1 - align);
    }

    bar.group.visible = p > .469 && p < .732;
    bar.group.position.set(mix(3.65, mobile ? .63 : 1.15, second) + .18 * pair + 4.60 * out,
      mix(.22, mobile ? -.60 : -.02, second) + out * .34, .36 + pair * .15 - out * .69);
    bar.group.rotation.set(.49 - .14 * pair, .32 - .48 * second + .52 * pair, .13 - .09 * second);
    bar.group.scale.setScalar(mix(.89, .82, pair));

    tracePose(signet, p, .291, .371, cues["fingerprint-transfer"], cues["fingerprint-finished"]);
    tracePose(bar, p, .495, .531, cues["soundwave-transfer"], cues["soundwave-finished"], true);

    const packaging = box.current;
    const boxScale = mix(1, cargoBoxScale, parkBox);
    const boxHeading = mix(-.16, 0, ease(p, cues["box-close"], .850));
    lid.current.rotation.x = -1.94 * ease(p, .655, .695) * (1 - ease(p, cues["lid-lower"], cues["box-close"]));
    const vanObject = van.current;
    vanObject.position.copy(road.getPointAt(leave, world)).lerp(entrance, 1 - vanEntry);
    road.getTangentAt(leave, direction);
    vanObject.rotation.y = -Math.atan2(direction.z, direction.x) * ease(p, cues["vehicle-depart"], .935);
    const wheelDistance = approachLength * vanEntry + roadLength * leave;
    wheels.current.forEach((wheel) => { if (wheel) wheel.rotation.z = (approachLength * vanEntry - roadLength * leave) / .322; });
    door.current.rotation.y = -cargoDoorOpen * ease(p, cues["vehicle-stop"], cues["door-open"]) *
      (1 - ease(p, cues["door-close"], cues["door-closed"]));
    if (p < cues["cargo-level"]) {
      packaging.position.set(mix(mix(boxX(p), -.58, parkBox), vanAt.x + cargoApproach, dock),
        mix(mix(boxY(p), 0, parkBox), cargoFloor, liftBox), mix(.09, vanAt.z, dock));
      packaging.rotation.y = boxHeading;
    } else {
      world.set(mix(cargoApproach, cargoDepth, load), cargoFloor, 0).applyAxisAngle(up, vanObject.rotation.y);
      packaging.position.copy(vanObject.position).add(world);
      packaging.rotation.y = vanObject.rotation.y;
    }
    packaging.scale.setScalar(boxScale);
    const seatWorld = world.copy(seat.anchor);
    seatWorld.y += .70 * (1 - lower);
    seatWorld.multiplyScalar(boxScale).applyAxisAngle(up, packaging.rotation.y).add(packaging.position);
    signet.group.position.set(
      mix(mobile ? -.64 * second - .18 * pair : -1.14 * second - .29 * pair + .61 * out, seatWorld.x, usher),
      mix(.03 + .10 * engrave + (mobile ? .69 : .22) * second, seatWorld.y, usher),
      mix(-.49 * second + pair * .12, seatWorld.z, usher),
    );
    signet.group.rotation.set(mix(mix(.23, .49, engrave), boxRingAngle, usher),
      mix(-.29, -.48, turn) * (1 - usher) + packaging.rotation.y * usher, mix(-.15, .055, turn) * (1 - usher), "YXZ");
    signet.group.scale.setScalar(mix(1 - .10 * second, boxRingScale * boxScale, usher));
    signet.group.visible = p <= cues["box-close"];
    const contactGap = p >= cues["ring-placement"] && signet.group.visible
      ? seatWorld.y - signet.group.position.y : undefined;
    if (seatShadow.current) {
      seatShadow.current.visible = lower > .08 && signet.group.visible;
      seatShadow.current.position.set(0, seatElevation + .001, 0);
      seatShadow.current.scale.set(mix(1.32, .86, lower), 1, mix(.97, .61, lower));
      shadowOpacity(seatShadow.current, mix(.09, .32, lower));
    }

    positionAssemblyCamera(camera, p, size.width / size.height, mobile, focus, sight, frame.current.scroll);
    const hasVehicle = p >= cues["vehicle-enter"];
    if (hasVehicle) {
      resetProjection();
      projectFootprint(vanObject, vanFootprint, camera, size.width, size.height);
    }
    const vanBounds = process.env.NODE_ENV === "development" && hasVehicle ? { ...projection } : undefined;
    vanObject.visible = hasVehicle && projection.left <= size.width + 4 && projection.right >= -4;
    packaging.visible = p >= .646 && (p < cues["cargo-loaded"] || vanObject.visible);

    if (signetShadow.current) {
      signetShadow.current.visible = p < cues["cargo-loaded"];
      const object = p < .682 ? signet.group : packaging;
      const boxActive = p >= .682;
      signetShadow.current.position.set(object.position.x + .06, boxActive ? mix(-.28, -.018, parkBox) : -1.12, object.position.z + .04);
      signetShadow.current.rotation.y = object.rotation.y;
      signetShadow.current.scale.set(boxActive ? boxSize[0] * boxScale * (1.4 + .56 * liftBox) : 3.3, 1,
        boxActive ? boxSize[2] * boxScale * (1.18 + .36 * liftBox) : 2.1);
      shadowOpacity(signetShadow.current, .33 * (1 - .46 * liftBox) * (1 - load));
    }
    if (secondShadow.current) {
      secondShadow.current.visible = bar.group.visible || vanObject.visible;
      const object = p < .8 ? bar.group : vanObject;
      secondShadow.current.position.set(object.position.x, p < .8 ? -1.11 : -.029, object.position.z);
      secondShadow.current.rotation.y = object.rotation.y;
      secondShadow.current.scale.set(p < .8 ? 2.5 : 4.4, 1, p < .8 ? 1.8 : 2.45);
    }

    const note = assemblyNote(frame.current.scroll);
    if (note) {
      let subject = signet.group, bounds = signet.bounds;
      switch (note.id) {
        case "soundwave":
          subject = bar.group;
          break;
        case "latch":
          subject = packaging;
          bounds = boxFootprint;
          break;
        case "cargo":
          subject = vanObject;
          bounds = vanFootprint;
          break;
      }
      resetProjection();
      let companion: ScreenFootprint | undefined;
      if (subject === bar.group && signet.group.visible) {
        projectRing(signet, camera, size.width, size.height);
        companion = Object.assign(companionProjection, projection);
        resetProjection();
      } else if (note.id === "finished-pair" && bar.group.visible) {
        projectRing(bar, camera, size.width, size.height);
        companion = Object.assign(companionProjection, projection);
        resetProjection();
      }
      if (subject === bar.group) projectRing(bar, camera, size.width, size.height);
      else if (subject === signet.group) projectRing(signet, camera, size.width, size.height);
      else projectFootprint(subject, bounds, camera, size.width, size.height);
      if (note.id === "cargo") projectFootprint(door.current, doorFootprint, camera, size.width, size.height);
      frame.current.readout?.(note, projection, companion);
    } else {
      frame.current.readout?.();
    }
    const trace = frame.current.trace && assemblyTrace(frame.current.scroll, p);
    if (trace) {
      const ring = trace.id === "fingerprint" ? signet : bar;
      projectSource(ring, camera, size.width, size.height);
      resetProjection();
      if (ring.group.visible) projectRing(ring, camera, size.width, size.height);
      Object.assign(traceSubject, projection);
      const other = ring === signet ? bar : signet;
      resetProjection();
      if (other.group.visible) projectRing(other, camera, size.width, size.height);
      Object.assign(traceCompanion, projection);
      frame.current.trace?.(trace, traceTarget, ring.group.visible ? traceSubject : undefined,
        other.group.visible ? traceCompanion : undefined);
    } else {
      frame.current.trace?.();
    }
    if (readyFrame.current === null) readyFrame.current = requestAnimationFrame(ready);
    if (process.env.NODE_ENV === "development" && (window as AssemblyLab).memoraAssemblyInspect) {
      gl.domElement.dataset.assemblyInspection = JSON.stringify({
        pose: p,
        scroll: frame.current.scroll,
        stoneLift: stone && (stone.stone.position.y - stone.seat.y) * stone.scale,
        seatClearance: boxInteriorCeiling - seat.bounds.max.y,
        lidAngle: lid.current.rotation.x,
        boxVisible: packaging.visible,
        vanVisible: vanObject.visible,
        cargo: load,
        doorAngle: door.current.rotation.y,
        wheelTravel: wheelDistance,
        departure: leave,
        vanBounds,
        camera: camera.position.toArray(),
        cameraFov: camera.fov,
        boxScale,
        ringScale: signet.group.scale.x,
        contactGap,
        seatBounds: { min: seat.bounds.min.toArray(), max: seat.bounds.max.toArray() },
        boxInVan: p >= cues["vehicle-stop"] ? vanObject.worldToLocal(corner.copy(packaging.position)).toArray() : undefined,
        geometryClearance,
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
      <directionalLight ref={key} position={[3, 5, 4]} intensity={1.42} color="#fff6e1" />
      <SoftShadow shadow={signetShadow} />
      <SoftShadow shadow={secondShadow} />
      <primitive object={models.signet.group} dispose={null} />
      <primitive object={models.bar.group} dispose={null} />
      <RingBox box={box} lid={lid}><SoftShadow shadow={seatShadow} /></RingBox>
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
