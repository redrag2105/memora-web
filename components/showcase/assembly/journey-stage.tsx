"use client";
import {
  EdgesGeometry,
  LineSegments,
  LineBasicMaterial,
  Plane,
  Vector3,
  Group,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  DirectionalLight,
  CatmullRomCurve3,
} from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Suspense, useRef, useEffect, useMemo, type RefObject } from "react";
import { prepareAssembly, type AssemblyModels } from "./assembly-models";
import { gsap } from "@/lib/gsap-setup";
import type { Journey } from "./journey-motion";
const clamp = gsap.utils.clamp(0, 1),
  ease = gsap.parseEase("sine.inOut");
const E = (x: number, a: number, b: number) => ease(clamp((x - a) / (b - a)));
type Ring = AssemblyModels["bar"];
type Props = {
  models: AssemblyModels;
  motion: Journey;
  ready: () => void;
  failed: () => void;
};
export { prepareAssembly };
import {
  RingBox,
  AssemblyVehicle,
} from "@/components/showcase/assembly/assembly-props";
import {
  fitSeat,
  boxRingAngle,
  boxRingScale,
  cargoFloor,
  cargoDepth,
  cargoApproach,
  cargoBoxScale,
  cargoDoorOpen,
} from "@/components/showcase/assembly/assembly-blocking";
import {
  BufferGeometry,
  Float32BufferAttribute,
  DoubleSide,
  MathUtils,
} from "three";
import { measureEngravingArtwork } from "@/lib/design-geometry/engraving-artwork";
import { engravingReliefTexture } from "@/components/3d/studio-engraving-relief";
const mix = MathUtils.lerp;
function inscription(ring: Ring) {
  const art = measureEngravingArtwork(
    "Always",
    undefined,
    'italic 500 56px "Memora Newsreader", Georgia, serif',
  );
  if (!art) throw new Error("No canvas");
  const { canvas, context, lines, fontSpec, x, y } = art;
  context.font = fontSpec;
  context.fillStyle = "#000";
  context.fillText(lines[0], x, y);
  const paper = document.createElement("canvas");
  paper.width = paper.height = 1024;
  const brush = paper.getContext("2d")!;
  const { center, rotation } = ring.uv;
  brush.translate(center[0] * 1024, center[1] * 1024);
  brush.rotate(rotation);
  const width = (((ring.source.right - ring.source.left) * 1024) / 1.3) * 0.72,
    height = (width * canvas.height) / canvas.width;
  brush.drawImage(canvas, -width / 2, -height / 2, width, height);
  return engravingReliefTexture(
    brush.getImageData(0, 0, 1024, 1024).data,
    1024,
    1024,
  );
}
function Silk({ motion, ring }: { motion: Journey; ring: Group }) {
  const ref = useRef<Mesh>(null!);
  // Coordinates are in band space. The central span crosses the bore along local Z.
  const path = useMemo(
    () =>
      new CatmullRomCurve3(
        [
          [-7, -4.7, -3],
          [-4.4, -2.65, -2.2],
          [-2.1, -1.4, -1.4],
          [-1, -0.63, -1.1],
          [-0.22, -0.21, -0.81],
          [0.04, -0.15, 0],
          [0.16, -0.28, 0.86],
          [0.73, -0.6, 1.26],
          [1.51, -0.24, 0.91],
          [1.96, 0.66, 0.28],
          [2.35, 1.83, -0.29],
          [2.15, 3.06, -0.65],
          [2.55, 4.7, -1.1],
          [4.4, 6.9, -1.6],
        ].map(([x, y, z]) => new Vector3(x, y, z)),
      ),
    [],
  );
  const frames = useMemo(() => path.computeFrenetFrames(256, false), [path]);
  const point = useMemo(() => new Vector3(), []),
    side = useMemo(() => new Vector3(), []),
    normal = useMemo(() => new Vector3(), []),
    tangent = useMemo(() => new Vector3(), []);
  const geo = useMemo(() => {
    const g = new BufferGeometry(),
      idx: number[] = [],
      uv: number[] = [];
    for (let i = 0; i <= 128; i++)
      for (let j = 0; j <= 6; j++) {
        const k = i * 7 + j;
        uv.push(i / 128, j / 6);
        if (i < 128 && j < 6) idx.push(k, k + 7, k + 1, k + 1, k + 7, k + 8);
      }
    g.setIndex(idx);
    g.setAttribute(
      "position",
      new Float32BufferAttribute(new Float32Array(129 * 7 * 3), 3),
    );
    g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    return g;
  }, []);
  useFrame(() => {
    const k = E(motion.t, 1.014, 1.205);
    ref.current.visible = k > 0 && k < 1;
    if (!ref.current.visible) return;
    ref.current.position.copy(ring.position);
    ref.current.quaternion.copy(ring.quaternion);
    ref.current.scale.copy(ring.scale);
    const pos = ref.current.geometry.attributes.position;
    for (let i = 0; i <= 128; i++) {
      const u = i / 128,
        s = k * 1.8 - 0.8 + u * 0.8;
      const q = clamp(s);
      path.getPointAt(q, point);
      path.getTangentAt(q, tangent);
      point.addScaledVector(tangent, (s - q) * path.getLength());

      // Transport the fabric frame along the path so the silk turns with the ring.
      const frame = q * 256;
      const index = Math.min(255, Math.floor(frame));
      const twist = -0.35 + 0.72 * Math.sin(q * 7 - k * 3.2);
      side
        .copy(frames.normals[index])
        .lerp(frames.normals[index + 1], frame - index)
        .normalize()
        .applyAxisAngle(tangent, twist);
      normal.crossVectors(tangent, side).normalize();
      const endTaper = 0.69 + 0.31 * Math.sin(u * Math.PI);
      const opening = 1 - E(q, 0.22, 0.35) * (1 - E(q, 0.45, 0.58)) * 0.32;
      const ripple = Math.sin(u * 23 - k * 9);
      const relax = 1 - Math.sin(q * Math.PI) ** 4 * 0.7;
      for (let j = 0; j <= 6; j++) {
        const v = j / 6 - 0.5,
          w = v * 0.31 * endTaper * opening,
          h =
            (Math.cos(v * Math.PI) * 0.024 +
              ripple * (0.014 + 0.076 * v * v) +
              v * Math.sin(u * 34 - k * 12) * 0.026) *
            relax;
        pos.setXYZ(
          i * 7 + j,
          point.x + w * side.x + h * normal.x,
          point.y + w * side.y + h * normal.y,
          point.z + w * side.z + h * normal.z,
        );
      }
    }
    pos.needsUpdate = true;
    ref.current.geometry.computeVertexNormals();
  });
  return (
    <mesh ref={ref} geometry={geo} frustumCulled={false} position={[0, 0, -12]}>
      <meshPhysicalMaterial
        color="#eddec4"
        side={DoubleSide}
        metalness={0}
        roughness={0.53}
        specularIntensity={0.42}
        anisotropy={0.48}
        envMapIntensity={0.72}
        sheen={0.74}
        sheenColor="#fff7db"
        sheenRoughness={0.67}
      />
    </mesh>
  );
}

function engrave(
  ring: Ring & { lastKind?: string; sparkAt?: number },
  p: number,
  kind: string,
) {
  const now = performance.now();
  if (ring.lastKind !== kind || p < 0.9) {
    ring.sparkAt = undefined;
    ring.lastKind = kind;
  }
  if (p >= 0.96 && ring.sparkAt === undefined) ring.sparkAt = now;
  const flash =
    ring.sparkAt === undefined ? 0 : clamp((now - ring.sparkAt) / 860);
  const { source, relief } = ring;
  const d = E(p, 0, 0.51),
    r = E(p, 0.46, 0.96);
  const gleam = E(flash, 0, 0.32) * (1 - E(flash, 0.62, 1));
  source.mesh.visible = p > 0 && (p < 1 || gleam > 0);
  source.mesh.position
    .copy(source.center)
    .addScaledVector(source.normal, 0.105 * (1 - d) + 0.008);
  const edge = source.left + (source.right - source.left + 0.027) * r;
  const u = source.mesh.material.uniforms;
  u.flash.value = gleam;
  u.mid.value = ring.uv.center[1];
  u.sweep.value = mix(
    source.left * 0.8 + source.right * 0.2,
    source.right * 0.8 + source.left * 0.2,
    E(flash, 0, 1),
  );
  u.edge.value = edge;
  u.burn.value = d;
  u.strength.value = E(p, 0, 0.32) * (1 - E(p, 0.9, 1));
  relief.reveal(edge, 0.77);
}
function Ground({
  anchor,
  motion,
  truck = false,
}: {
  anchor: RefObject<Group>;
  motion: Journey;
  truck?: boolean;
}) {
  const ref = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null!);
  useFrame(() => {
    const object = anchor.current,
      shadow = ref.current;
    if (!object) return;
    shadow.visible = object.visible;
    if (!shadow.visible) return;
    shadow.position.set(
      object.position.x,
      truck ? 0.015 : object.position.y - 0.008,
      object.position.z,
    );
    const k = object.scale.x;
    shadow.scale.set((truck ? 5.3 : 3.8) * k, (truck ? 2.2 : 3.4) * k, 1);
    shadow.material.uniforms.alpha.value = truck
      ? 0.45
      : 0.29 * (1 - E(motion.t, 1.5, 1.55));
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry />
      <shaderMaterial
        transparent
        depthWrite={false}
        uniforms={{ alpha: { value: 0 } }}
        vertexShader="varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
        fragmentShader="varying vec2 p;uniform float alpha;void main(){float r=dot(p,p);gl_FragColor=vec4(.15,.14,.12,alpha*exp(-3.*r)*(1.-smoothstep(.58,1.,r)));}"
      />
    </mesh>
  );
}
function Product({ models, motion, ready, failed }: Props) {
  const { signet: a, bar: b } = models,
    light = useRef<DirectionalLight>(null!);
  const box = useRef<Group>(null!),
    lid = useRef<Group>(null!),
    van = useRef<Group>(null!),
    door = useRef<Group>(null!),
    wheels = useRef<(Group | null)[]>([]);
  const letters = useMemo(() => inscription(b), [b]);
  const seat = useMemo(() => fitSeat(b.bounds), [b]);
  const render = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    motion.invalidate = render;
    render();
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", failed);
    return () => {
      motion.invalidate = undefined;
      canvas.removeEventListener("webglcontextlost", failed);
      letters.dispose();
    };
  }, [motion, render, gl, failed, letters]);
  const pending = useRef(false);
  const drawing = useRef<
    {
      o: Mesh<BufferGeometry, MeshStandardMaterial>;
      pen: LineSegments<EdgesGeometry, LineBasicMaterial>;
      surface: Plane;
      outline: Plane;
    }[]
  >([]);
  useEffect(() => {
    const surface = new Plane(new Vector3(1, 0, 0), 0),
      outline = new Plane(new Vector3(-1, 0, 0), 0);
    const parts: Mesh<BufferGeometry, MeshStandardMaterial>[] = [];
    a.group.traverse((o) => {
      if (o instanceof Mesh && /RING_BODY|ENGRAVE_SURFACE/i.test(o.name))
        parts.push(o);
    });
    for (const o of parts) {
      const pen = new LineSegments(
        new EdgesGeometry(o.geometry, 8),
        new LineBasicMaterial({
          color: "#846134",
          transparent: true,
          clippingPlanes: [outline],
        }),
      );
      o.add(pen);
      drawing.current.push({ o, pen, surface, outline });
    }
    return () => {
      for (const { o, pen } of drawing.current) {
        o.remove(pen);
        pen.material.dispose();
        pen.geometry.dispose();
        o.material.clippingPlanes = null;
      }
      drawing.current = [];
    };
  }, [a]);
  useFrame(({ camera, size, clock }) => {
    if (!("fov" in camera)) return;
    const { t, drag } = motion;
    const r = size.width / size.height,
      st = size.width <= 740 || r <= 1,
      time = clock.elapsedTime;
    const x = drag.x,
      y = drag.y;
    const arrive = E(t, 0.075, 0.211),
      cross = E(t, 0.213, 0.348),
      drop = E(t, 0.294, 0.381);
    const close = E(t, 0.38, 0.457),
      align = E(t, 0.487, 0.56),
      tunnel = E(t, 0.561, 0.722);
    const wave = E(t, 0.703, 0.798),
      pair = E(t, 0.836, 0.977);
    const centre = E(t, 0.385, 0.456);
    const rock = Math.sin(time * 0.64) * 0.038;
    const opening = 1 - align;
    const near = Math.min(1, r / (st ? 1 : 1.56));
    const maxZ = 6;
    const z = maxZ - 12 * tunnel;
    const unit = st ? 3.86 : 4.15;
    const span = unit / near;
    camera.position.set(0, 0, z);
    camera.rotation.set(0, 0, 0);
    camera.near = 0.025;
    camera.fov = (360 * Math.atan(span / 12)) / Math.PI;
    camera.updateProjectionMatrix();
    const assist = 1 - E(t, 0.51, 0.55) + E(t, 0.725, 0.77);
    const signetX = st
      ? 0
      : (0.204 - 0.419 * cross + 0.435 * centre) * span * r;
    const signetY = st
      ? (-0.075 + 0.195 * cross - 0.205 * centre) * span
      : -0.12 + 0.12 * cross - 0.18 * Math.sin(Math.PI * drop);
    a.group.visible = t < 0.65;
    const lens = st ? 1.09 : 1.13;
    if (t < 0.65) {
      a.group.position.set(
        signetX * opening,
        signetY * opening -
          0.96 * (1 - arrive) -
          0.55 * close * opening +
          0.065 * align,
        0,
      );
      a.group.rotation.set(
        (0.32 + 0.32 * arrive + 0.36 * close + rock) * opening + y * assist,
        (-2.97 + 2.49 * arrive + 1.03 * cross - 0.92 * close + rock) * opening +
          x * assist,
        (-0.53 + 0.23 * arrive + 0.57 * cross - 0.47 * close) * opening +
          0.16 * align,
        "YXZ",
      );
      a.group.scale.setScalar(
        (0.17 + 0.83 * arrive) * (lens + 0.23 * close * opening - 0.07 * align),
      );
    } else {
      const spread = st ? 0.219 : 0.168;
      a.group.position.set(
        (-1.15 + pair * (1.15 - spread)) * span * r,
        (st ? -0.05 : -0.07) * span,
        -12,
      );
      a.group.rotation.set(
        0.38 + 0.3 * pair + y,
        -1.42 + 1.08 * pair + x + rock,
        -0.28 + 0.22 * pair,
        "YXZ",
      );
      a.group.scale.setScalar(st ? 0.66 : 0.91);
    }
    const draft = E(t, 0.125, 0.191);
    for (const { o, pen, surface, outline } of drawing.current) {
      const cut = a.group.position.x + (1.57 - 3.14 * draft) * a.group.scale.x;
      surface.constant = -cut;
      outline.constant = cut;
      pen.material.opacity = 0.91 * (1 - draft);
      pen.visible = draft < 1;
      if (draft < 1 && !o.material.clippingPlanes) {
        o.material.clippingPlanes = [surface];
        o.material.needsUpdate = true;
      }
      if (draft >= 1 && o.material.clippingPlanes) {
        o.material.clippingPlanes = null;
        o.material.needsUpdate = true;
      }
    }
    const gem = a.stone;
    if (gem) {
      gem.stone.visible = t > 0.293;
      gem.stone.position.copy(gem.seat);
      gem.stone.position.y += ((st ? 1.38 : 0.66) * (1 - drop)) / gem.scale;
      gem.stone.position.x += (0.24 * Math.sin(Math.PI * drop)) / gem.scale;
      gem.stone.rotation.z = (1 - drop) * 2.2;
      gem.stone.scale.setScalar((gem.stone.userData.s ??= gem.stone.scale.x));
      gem.stone.scale.multiplyScalar(
        E(t, 0.293, 0.324) * (1 + 1.4 * Math.sin(drop * Math.PI)),
      );
    }
    const turn = E(t, 0.844, 0.936),
      centreRing = E(t, 1, 1.073);
    const easeOut = 1 - E(t, 0.983, 1.044);
    const lift = E(t, 1.13, 1.232),
      lower = E(t, 1.232, 1.292),
      shut = E(t, 1.306, 1.364);
    const park = E(t, 1.366, 1.458),
      vanIn = E(t, 1.402, 1.483),
      up = E(t, 1.503, 1.542),
      load = E(t, 1.547, 1.584);
    const depart = E(t, 1.62, 1.775),
      openingDoor = E(t, 1.476, 1.515) * (1 - E(t, 1.589, 1.617));
    const road = 2.72 + 7 * (1 - vanIn) + (st ? 9 : 14) * depart,
      angle = -0.16 * (1 - park);
    const base = box.current,
      truck = van.current;
    base.visible = t > 1.128 && t < 1.606;
    base.position.set(
      mix(mix(0, -0.58, park), 2.72 + mix(cargoApproach, cargoDepth, load), up),
      mix(-5.3, 0, lift) + cargoFloor * up,
      -12 - 0.4 * park,
    );
    base.rotation.y = angle;
    base.scale.setScalar(mix(1, cargoBoxScale, park));
    lid.current.rotation.x = -1.94 * E(t, 1.133, 1.219) * (1 - shut);
    truck.visible = t > 1.401 && depart < 1;
    truck.position.set(road, 0, -12.4);
    door.current.rotation.y = -cargoDoorOpen * openingDoor;
    wheels.current.forEach((w) => {
      if (w) w.rotation.z = (7 * vanIn - 1.97 * depart) / 0.322;
    });
    const settle = E(t, 1.158, 1.24);
    const view = E(t, 1.122, 1.247);
    if (t > 1.12) {
      const follow = park,
        camAngle = 0.82 * view - 0.29 * shut - 0.23 * park;
      const azimuth = -0.52 * park;
      const targetX = mix(0, 1.58, park);
      const targetY =
        0.77 * view - 0.28 * shut + 0.32 * park + (st ? -0.58 : 0) * follow;
      const targetZ = -12 - 0.28 * park;
      camera.position.set(
        targetX + 6 * Math.sin(azimuth) * Math.cos(camAngle),
        targetY + 6 * Math.sin(camAngle),
        targetZ + 6 * Math.cos(azimuth) * Math.cos(camAngle),
      );
      camera.lookAt(targetX, targetY, targetZ);
      const span2 =
        mix(span, Math.max(4.77, 3.91 / r), view) +
        park * (Math.max(4.8, 6.48 / r) - Math.max(4.77, 3.91 / r));
      camera.fov = (360 * Math.atan(span2 / 12)) / Math.PI;
      camera.updateProjectionMatrix();
      const showing = view * (1 - park);
      camera.projectionMatrix.elements[8] -= st ? 0 : 0.29 * showing;
      camera.projectionMatrix.elements[9] +=
        showing * (st ? 0.265 : 0.115) * (1 - 0.5 * shut) + 0.065 * park;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    const px = st ? 0 : mix(-0.211, 0.204, turn) * span * r;
    const py = st ? mix(0.106, -0.078, turn) * span - 0.23 : -0.43;
    b.group.position.set(
      mix(px * wave * (1 - centreRing), seat.anchor.x, settle),
      mix(
        py * wave * (1 - centreRing),
        seat.anchor.y + 0.86 * (1 - lower),
        settle,
      ),
      -12 + seat.anchor.z * settle,
    );
    b.group.rotation.set(
      mix(
        0.36 +
          0.76 * wave +
          0.19 * turn -
          0.57 * centreRing +
          y * assist * easeOut,
        boxRingAngle,
        settle,
      ),
      mix(
        -1.34 +
          1.7 * wave +
          turn * 5.79 +
          x * assist * easeOut +
          rock +
          centreRing * 0.78,
        Math.PI * 2 + angle,
        settle,
      ),
      mix(0.22 - 0.4 * wave + 0.24 * turn, 0, settle),
      "YXZ",
    );
    b.group.scale.setScalar(
      mix(
        E(t, 0.648, 0.71) *
          (0.73 + (st ? 0.41 : 0.49) * wave - 0.22 * centreRing),
        boxRingScale,
        settle,
      ),
    );
    b.group.visible = t > 0.648 && t < 1.366;
    const words = t > 0.89;
    const texture = words ? letters : b.engraving.texture;
    if (b.source.mesh.material.uniforms.groove.value !== texture) {
      b.relief.apply(texture, b.engraving.depthUv);
      b.source.mesh.material.uniforms.groove.value = texture;
    }
    engrave(a, (t - 0.409) / 0.075, "fingerprint");
    engrave(
      b,
      words ? (t - 0.913) / 0.072 : (t - 0.742) / 0.066,
      words ? "text" : "soundwave",
    );

    light.current.position.set(
      5 * Math.sin(t * 29 + rock) + x,
      5,
      4 + Math.cos(t * 41),
    );
    if (!pending.current && motion.invalidate) {
      pending.current = true;
      requestAnimationFrame(() => {
        if (motion.invalidate) ready();
        else pending.current = false;
      });
    }
  }, -1);
  return (
    <>
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#857969"]} />
        <Lightformer
          intensity={4.6}
          color="#fff6e4"
          position={[1, 4, 3]}
          rotation={[Math.PI / 3, 0, -0.25]}
          scale={[6, 2, 1]}
        />
        <Lightformer
          intensity={2.55}
          color="#e0edff"
          position={[-3, 2, -2]}
          rotation={[0, -0.95, -0.25]}
          scale={[4, 6, 1]}
        />
        <Lightformer
          intensity={3}
          color="#fff9ed"
          position={[2, 1, -4]}
          rotation={[0, 0.4, 0]}
          scale={[6, 0.8, 1]}
        />
        <Lightformer
          intensity={1.3}
          color="#ffecd9"
          position={[1, -2, 1]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[6, 4, 1]}
        />
      </Environment>
      <hemisphereLight args={["#faf4ef", "#c4b8bd", 0.86]} />
      <directionalLight
        ref={light}
        position={[2, 5, 4]}
        intensity={1.7}
        color="#fff6e1"
      />
      <Ground motion={motion} anchor={box} />
      <Ground motion={motion} anchor={van} truck />
      <Silk motion={motion} ring={b.group} />
      <RingBox box={box} lid={lid} />
      <AssemblyVehicle van={van} door={door} wheels={wheels} />
      <primitive object={a.group} />
      <primitive object={b.group} />
    </>
  );
}
export default function JourneyStage(props: Props) {
  return (
    <Canvas
      dpr={[1, 1.55]}
      frameloop="demand"
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }}
      gl={{ alpha: true, antialias: true }}
    >
      <Suspense fallback={null}>
        <Product {...props} />
      </Suspense>
    </Canvas>
  );
}
