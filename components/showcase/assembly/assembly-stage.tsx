"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Box3, CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3, type Group } from "three";
import type { AssemblyModels } from "./assembly-models";
import { RingBox, AssemblyVehicle } from "./assembly-props";
import { assemblyCues as cues, assemblyNote, type AssemblyNote } from "./assembly-score";

export type ScreenFootprint = { left: number; right: number; top: number; bottom: number };

export type AssemblyFrame = {
  progress: number;
  invalidate?: () => void;
  readout?: (note?: AssemblyNote, x?: number, y?: number, bounds?: ScreenFootprint) => void;
};

const mix = MathUtils.lerp;
const between = (p: number, start: number, end: number) => MathUtils.clamp((p - start) / (end - start), 0, 1);
const ease = (p: number, start: number, end: number) => {
  const t = between(p, start, end);
  return t * t * (3 - 2 * t);
};
const vanAt = new Vector3(1.17, 0, -.32);
const road = new CatmullRomCurve3([
  vanAt, new Vector3(2.3, 0, -.22), new Vector3(4.45, 0, -.75), new Vector3(8.2, 0, -3.65), new Vector3(13.6, 0, -7.2),
]);
const entrance = new Vector3(7.3, 0, .85);
const focus = new Vector3(), sight = new Vector3(), world = new Vector3(), direction = new Vector3();
const up = new Vector3(0, 1, 0);
const corner = new Vector3();
const boxFootprint = new Box3(new Vector3(-1.05, 0, -1.02), new Vector3(1.05, .81, 1.02));
const openBoxFootprint = new Box3(new Vector3(-1.05, 0, -1.6), new Vector3(1.05, 2.27, 1.02));
const vanFootprint = new Box3(new Vector3(-1.66, 0, -.71), new Vector3(1.65, 1.57, .71));
const doorFootprint = new Box3(new Vector3(-.112, -.02, -1.16), new Vector3(.025, .89, .02));
const projection: ScreenFootprint = { left: 0, right: 0, top: 0, bottom: 0 };

function projectFootprint(object: Group, bounds: Box3, camera: PerspectiveCamera, width: number, height: number) {
  const { min, max } = bounds;
  object.updateWorldMatrix(true, false);
  for (let index = 0; index < 8; index += 1) {
    corner.set(index & 1 ? min.x : max.x, index & 2 ? min.y : max.y, index & 4 ? min.z : max.z);
    corner.applyMatrix4(object.matrixWorld).project(camera);
    const x = (corner.x + 1) * width / 2, y = (1 - corner.y) * height / 2;
    projection.left = Math.min(projection.left, x);
    projection.top = Math.min(projection.top, y);
    projection.right = Math.max(projection.right, x);
    projection.bottom = Math.max(projection.bottom, y);
  }
}

function tracePose(ring: AssemblyModels["signet"], p: number, draw: number, approach: number, contact: number, finish: number) {
  const { source, relief } = ring;
  const inFlight = p > draw && p < finish;
  const reveal = ease(p, contact, finish);
  source.mesh.visible = inFlight;
  source.mesh.position.copy(source.center).addScaledVector(source.normal, mix(.69, .006, ease(p, approach, contact)));
  source.mesh.material.uniforms.edge.value = mix(source.left, source.right + .03, ease(p, draw, approach));
  source.mesh.material.uniforms.strength.value = 1 - reveal;
  relief.reveal(mix(source.left, source.right + .027, reveal), .41);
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
  const objects = useRef(models);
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

  useFrame(({ camera, size }) => {
    if (!box.current || !lid.current || !van.current || !door.current || !(camera instanceof PerspectiveCamera)) return;
    const { signet, bar } = objects.current;
    const p = frame.current.progress, mobile = size.width <= 720;
    const turn = ease(p, .02, .23);
    const engrave = ease(p, .26, .40);
    const second = ease(p, .474, .525);
    const pair = ease(p, .573, .642);
    const usher = ease(p, .695, .745);
    const lower = ease(p, .731, .748);
    const pack = ease(p, .784, .831);
    const vanEntry = ease(p, .831, .851);
    const approach = ease(p, .855, .870);
    const load = ease(p, .868, cues["cargo-loaded"]);
    const leave = ease(p, cues["vehicle-depart"], .937);
    const out = ease(p, .641, .711);
    const stoneRoom = ease(p, .084, .135) * (1 - ease(p, .209, .262));

    signet.group.rotation.set(mix(mix(.23, .41, engrave), 1.36, usher), mix(-.29, -.48, turn) * (1 - usher), mix(-.15, .055, turn) * (1 - usher));
    signet.group.scale.setScalar(mix(1 - .10 * second, .318, usher));
    signet.group.position.set(
      mix(mobile ? -.64 * second - .18 * pair : -1.14 * second - .29 * pair + .61 * out, boxX(p), usher),
      mix(.03 + .10 * engrave + (mobile ? .69 : .22) * second, boxY(p) + mix(1.12, .38, lower), usher),
      mix(-.49 * second + pair * .12, .09, usher),
    );
    // Once seated, inherit exactly the box displacement until the lid covers the ring.
    if (p >= cues["ring-placement"]) signet.group.position.set(boxX(p), boxY(p) + .38, .09);
    signet.group.visible = p < cues["box-close"] + .006;
    const stone = signet.stone;
    if (stone) {
      stone.stone.visible = p > .10;
      stone.stone.position.copy(stone.seat);
      stone.stone.position.y += mix(.81, 0, ease(p, .126, cues["stone-seat"])) / stone.scale;
    }

    bar.group.visible = p > .469 && p < .732;
    bar.group.position.set(mix(3.65, mobile ? .63 : 1.15, second) + .18 * pair + 4.60 * out,
      mix(.22, mobile ? -.60 : -.02, second) + out * .34, .36 + pair * .15 - out * .69);
    bar.group.rotation.set(.49 - .14 * pair, .32 - .48 * second + .52 * pair, .13 - .09 * second);
    bar.group.scale.setScalar(mix(.89, .82, pair));

    tracePose(signet, p, .291, .371, cues["fingerprint-transfer"], cues["fingerprint-finished"]);
    tracePose(bar, p, .501, .531, cues["soundwave-transfer"], .585);

    const packaging = box.current;
    packaging.visible = p >= .646 && p < .937;
    const boxScale = mix(1, .47, pack);
    const turnBox = ease(p, .813, .853);
    lid.current.rotation.x = -1.98 * ease(p, .663, .700) * (1 - ease(p, .763, cues["box-close"]));
    const vanObject = van.current;
    vanObject.visible = p > .828 && p < .937;
    vanObject.position.copy(road.getPointAt(leave, world)).lerp(entrance, 1 - vanEntry);
    road.getTangentAt(leave, direction);
    vanObject.rotation.y = mix(.03, -Math.atan2(direction.z, direction.x), ease(p, .895, .923));
    const wheelDistance = entrance.distanceTo(vanAt) * vanEntry + road.getLength() * leave;
    wheels.current.forEach((wheel) => { if (wheel) wheel.rotation.z = -wheelDistance / .322; });
    door.current.rotation.y = 1.83 * ease(p, .849, .857) * (1 - ease(p, .879, .894));
    if (p < .868) {
      packaging.position.set(mix(boxX(p), vanAt.x - 2.22, approach), mix(boxY(p), .612, approach), mix(.09, -.32, approach));
      packaging.rotation.y = mix(-.16, .03, turnBox);
      packaging.scale.setScalar(boxScale);
    } else {
      world.set(mix(-2.22, -.92, load), .612, 0).applyAxisAngle(up, vanObject.rotation.y);
      packaging.position.copy(vanObject.position).add(world);
      packaging.rotation.y = vanObject.rotation.y;
      packaging.scale.setScalar(.47);
    }

    const depth = mix(5.3, 6.0, pack);
    const boxReveal = ease(p, .650, .725);
    const closedBox = ease(p, .772, .813) * (1 - vanEntry);
    const wide = .77 * second * (1 - out) + .76 * boxReveal * (1 - pack) + 1.24 * pack;
    const macro = ease(p, .315, .438) * (1 - ease(p, .456, .49));
    const viewSpan = mobile ? (3.19 + wide - .17 * macro) / (size.width / size.height) : 3.62 + wide - .28 * macro;
    focus.set(
      -.045 + .08 * second + .43 * boxReveal + .59 * vanEntry + 1.15 * ease(p, .894, .946),
      .10 + .16 * engrave + .51 * boxReveal - .57 * closedBox - .06 * vanEntry + .29 * stoneRoom,
      .05 - .35 * boxReveal,
    );
    sight.set(1.55 - .72 * engrave - 3.27 * vanEntry, 2.18 + 1.68 * engrave - 1.80 * vanEntry, 5.0).setLength(depth);
    camera.position.copy(focus).add(sight);
    camera.lookAt(focus);
    camera.fov = MathUtils.radToDeg(2 * Math.atan(viewSpan / (2 * depth)));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    if (signetShadow.current) {
      signetShadow.current.visible = p < .94;
      const object = p < .682 ? signet.group : packaging;
      signetShadow.current.position.set(object.position.x, p < .682 ? -1.12 : -.035, object.position.z);
      signetShadow.current.scale.set(mix(3.3, 2.9, boxReveal), 1, 2.1);
    }
    if (secondShadow.current) {
      secondShadow.current.visible = bar.group.visible || vanObject.visible;
      const object = p < .8 ? bar.group : vanObject;
      secondShadow.current.position.set(object.position.x, p < .8 ? -1.11 : -.029, object.position.z);
      secondShadow.current.scale.set(p < .8 ? 2.5 : 4.4, 1, p < .8 ? 1.8 : 2.45);
    }

    const note = assemblyNote(p);
    if (note) {
      let subject = signet.group, bounds = signet.bounds;
      switch (note.id) {
        case "blank":
          signet.group.localToWorld(world.set(signet.bounds.min.x + .14, -.34, .13));
          break;
        case "stone":
          stone?.stone.getWorldPosition(world);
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
      }
      world.project(camera);
      projection.left = projection.top = Infinity;
      projection.right = projection.bottom = -Infinity;
      projectFootprint(subject, bounds, camera, size.width, size.height);
      if (note.id === "soundwave") projectFootprint(signet.group, signet.bounds, camera, size.width, size.height);
      if (note.id === "cargo") projectFootprint(door.current, doorFootprint, camera, size.width, size.height);
      frame.current.readout?.(note, (world.x + 1) * size.width / 2, (1 - world.y) * size.height / 2, projection);
    } else {
      frame.current.readout?.();
    }
    if (readyFrame.current === null) readyFrame.current = requestAnimationFrame(ready);
  });

  return (
    <>
      <Environment resolution={128} frames={1}>
        <color attach="background" args={["#b7aa9b"]} />
        <Lightformer form="rect" intensity={4.0} color="#fff3de" position={[1, 4, 3]} rotation={[Math.PI / 3, 0, -.25]} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={3} color="#dde8fb" position={[-3, 2, -2]} rotation={[0, -.95, -.25]} scale={[4, 6, 1]} />
        <Lightformer form="rect" intensity={2.2} color="#fff8ee" position={[2, 1, -4]} rotation={[0, .4, 0]} scale={[7, 1.1, 1]} />
        <Lightformer form="rect" intensity={1.05} color="#f4d7b4" position={[1, -2, 1]} rotation={[-Math.PI / 2, 0, 0]} scale={[8, 5, 1]} />
      </Environment>
      <hemisphereLight args={["#faf3e7", "#c0abb0", 1.08]} />
      <directionalLight position={[3, 5, 4]} intensity={1.76} color="#fff6e1" />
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
