"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Ray, Raycaster, Vector2, type Box3, type Group } from "three";
import { sameGeometry, type CustomPlacement } from "@/lib/design-geometry/custom-placement";
import { buildRingSurface, stoneModelDimensions, type PhysicalScale, type RingSurface } from "@/lib/design-geometry/ring-surface";
import { planPlacement, type PlacementIntent, type PlacementPlan } from "@/lib/design-geometry/placement-operations";

type Props = {
  model: Group;
  intent: PlacementIntent;
  placements: readonly CustomPlacement[];
  bodyNodes?: readonly string[];
  scale?: PhysicalScale;
  protectedZones?: readonly Box3[];
  prohibitedZones?: readonly Box3[];
  sample?: { ray: Ray };
  onSurface: (surface: RingSurface) => void;
  onCommit: (plan: PlacementPlan) => void;
};

export function CustomGemstoneLayer({ model, intent, placements, bodyNodes, scale, protectedZones, prohibitedZones, sample,
  onSurface, onCommit }: Props) {
  const { camera, gl, invalidate } = useThree();
  const surface = useRef<RingSurface>({ status: "unavailable", reason: "NO_BODY" });
  const [ghost, setGhost] = useState<CustomPlacement[]>([]);
  const publishSurface = useEffectEvent(onSurface);
  const revision = intent.revision;

  useLayoutEffect(() => {
    const frame = model.parent;
    const ready = frame ? buildRingSurface(model, frame, { revision, bodyNodes, scale, protectedZones, prohibitedZones })
      : { status: "unavailable" as const, reason: "INVALID_FRAME" as const };
    surface.current = ready;
    publishSurface(ready);
    return () => { if (ready.status === "ready") ready.dispose(); };
  }, [model, revision, bodyNodes, scale, protectedZones, prohibitedZones]);

  const interact = useEffectEvent((ray: Ray, commit: boolean, canonical = false) => {
    const current = surface.current;
    const hit = current.status === "ready" ? canonical ? current.cast(ray) : current.pick(ray) : undefined;
    const plan = planPlacement(current, hit, intent, placements, commit);
    if (commit) { setGhost([]); onCommit(plan); }
    else setGhost(plan.status === "preview" ? plan.additions : []);
    invalidate();
  });

  useEffect(() => {
    if (!sample) return;
    const id = requestAnimationFrame(() => interact(sample.ray, true, true));
    return () => cancelAnimationFrame(id);
  }, [sample]);

  const cameraCanvas = gl.domElement;
  useFrame(() => {
    if (process.env.NODE_ENV === "development") {
      cameraCanvas.setAttribute("data-geometry-camera", [...camera.position.toArray(), ...camera.quaternion.toArray()].map((value) => value.toFixed(5)).join(","));
      cameraCanvas.setAttribute("data-geometry-gpu", String(gl.info.memory.geometries));
      cameraCanvas.setAttribute("data-geometry-ghost", String(ghost.length));
    }
  });
  useEffect(() => {
    const ray = new Raycaster();
    const ndc = new Vector2();
    const threshold = 6;
    const pointers = new Set<number>();
    let press: { id: number; x: number; y: number } | undefined;
    let pending = 0;
    const clear = () => {
      cancelAnimationFrame(pending);
      setGhost((current) => current.length ? [] : current);
      invalidate();
    };
    const project = (x: number, y: number, commit: boolean) => {
      const box = cameraCanvas.getBoundingClientRect();
      const u = (x - box.left) / box.width, v = (y - box.top) / box.height;
      if (u < 0 || u > 1 || v < 0 || v > 1 || !Number.isFinite(u + v)) return;
      camera.updateMatrixWorld();
      ray.setFromCamera(ndc.set(u * 2 - 1, 1 - v * 2), camera);
      interact(ray.ray, commit);
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      pointers.add(event.pointerId);
      press = pointers.size === 1 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : undefined;
      clear();
    };
    const move = (event: PointerEvent) => {
      const { clientX: x, clientY: y } = event;
      if (press && Math.hypot(x - press.x, y - press.y) > threshold) press = undefined;
      if (pointers.size || event.buttons || event.pointerType === "touch") return;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => project(x, y, false));
    };
    const end = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      if (press?.id !== event.pointerId) return;
      const distance = Math.hypot(event.clientX - press.x, event.clientY - press.y);
      press = undefined;
      if (event.type === "pointerup" && distance <= threshold) project(event.clientX, event.clientY, true);
    };
    cameraCanvas.addEventListener("pointerdown", down);
    cameraCanvas.addEventListener("pointermove", move);
    cameraCanvas.addEventListener("pointerup", end);
    cameraCanvas.addEventListener("pointercancel", end);
    cameraCanvas.addEventListener("lostpointercapture", end);
    cameraCanvas.addEventListener("pointerleave", clear);
    cameraCanvas.addEventListener("wheel", clear, { passive: true });
    return () => {
      cameraCanvas.removeAttribute("data-geometry-camera");
      cameraCanvas.removeAttribute("data-geometry-gpu");
      cameraCanvas.removeAttribute("data-geometry-ghost");
      cancelAnimationFrame(pending);
      cameraCanvas.removeEventListener("pointerdown", down);
      cameraCanvas.removeEventListener("pointermove", move);
      cameraCanvas.removeEventListener("pointerup", end);
      cameraCanvas.removeEventListener("pointercancel", end);
      cameraCanvas.removeEventListener("lostpointercapture", end);
      cameraCanvas.removeEventListener("pointerleave", clear);
      cameraCanvas.removeEventListener("wheel", clear);
    };
  }, [cameraCanvas, camera, invalidate]);

  const mm = scale && sameGeometry(scale.revision, revision) && scale.calibrationId.trim() ? scale.mmPerModelUnit : undefined;
  return <group>
    {placements.map((placement) => <GemPreview key={placement.id} placement={placement} mm={mm} />)}
    {ghost.map((placement) => <GemPreview key={`preview-${placement.id}`} placement={placement} mm={mm} ghost />)}
  </group>;
}

function GemPreview({ placement, mm, ghost }: { placement: CustomPlacement; mm?: number; ghost?: boolean }) {
  const dim = stoneModelDimensions(placement.stone, mm);
  if (!dim) return null;
  const { width, length, depth } = dim;
  const angular = placement.stone.cut === "square";
  return <group position={placement.anchor.point} quaternion={placement.anchor.orientation}>
    <mesh scale={[width / 2, depth / 2, length / 2]} position-y={depth / 2 + .003}>
      {angular ? <octahedronGeometry args={[1, 0]} /> : <icosahedronGeometry args={[1, 1]} />}
      <meshPhysicalMaterial color={placement.stone.color} roughness={.14} metalness={.14} clearcoat={.9}
        envMapIntensity={1.35} flatShading transparent={Boolean(ghost)} opacity={ghost ? .47 : 1} depthWrite={!ghost} />
    </mesh>
    {placement.setting === "rim" ? <mesh rotation-x={Math.PI / 2} position-y={.002} scale={[width, length, Math.min(width, length)]}>
      <torusGeometry args={[.45, .05, 8, 32]} />
      <meshStandardMaterial color="#c9a878" roughness={.28} metalness={.76} transparent={Boolean(ghost)} opacity={ghost ? .36 : 1} depthWrite={!ghost} />
    </mesh> : [-1, 1].flatMap((x) => [-1, 1].map((z) =>
      <mesh key={`${x}:${z}`} position={[x * width * .34, depth * .28, z * length * .34]}>
        <cylinderGeometry args={[width * .065, width * .08, depth * .58, 8]} />
        <meshStandardMaterial color="#c9a878" roughness={.28} metalness={.76} transparent={Boolean(ghost)} opacity={ghost ? .36 : 1} depthWrite={!ghost} />
      </mesh>))}
  </group>;
}
