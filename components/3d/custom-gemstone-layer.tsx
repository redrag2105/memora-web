"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Ray, Raycaster, Vector2, type Box3, type Group } from "three";
import { sameGeometry, type CustomPlacement } from "@/lib/design-geometry/custom-placement";
import { buildRingSurface, stoneModelDimensions, type PhysicalScale, type RingSurface } from "@/lib/design-geometry/ring-surface";
import { planPlacement, type PlacementIntent, type PlacementPlan } from "@/lib/design-geometry/placement-operations";
import { scaleForRevision } from "@/lib/design-geometry/placement-scale";
import type { SurfaceEngraving } from "@/lib/design-geometry/surface-placements";

type Props = {
  model: Group;
  intent: PlacementIntent;
  placements: readonly CustomPlacement[];
  placementRecords?: readonly CustomPlacement[];
  engravingPlacements?: readonly SurfaceEngraving[];
  bodyNodes?: readonly string[];
  generatedPreview?: boolean;
  scale?: PhysicalScale;
  protectedZones?: readonly Box3[];
  prohibitedZones?: readonly Box3[];
  sample?: { ray: Ray };
  enabled?: boolean;
  metalColor?: string;
  onSurface: (surface: RingSurface) => void;
  onCommit: (plan: PlacementPlan) => void;
  onHover?: (plan?: PlacementPlan) => void;
  selectedId?: string;
  onSelect?: (id: string) => void;
};

export function CustomGemstoneLayer({ model, intent, placements, bodyNodes, generatedPreview, scale, protectedZones, prohibitedZones, sample,
  placementRecords = placements, engravingPlacements, onSurface, onCommit, onHover, selectedId, onSelect, enabled = true, metalColor = "#c9a878" }: Props) {
  const { camera, gl, invalidate } = useThree();
  const surface = useRef<RingSurface>({ status: "unavailable", reason: "NO_BODY" });
  const [ghost, setGhost] = useState<{ key: string; items: CustomPlacement[] }>();
  const publishSurface = useEffectEvent(onSurface);
  const publishHover = useEffectEvent((plan?: PlacementPlan) => onHover?.(plan));
  const revision = intent.revision;
  const ghostKey = JSON.stringify([enabled, revision, intent.stone, intent.setting, intent.moving, intent.snap, intent.symmetric,
    placements, placementRecords, engravingPlacements]);
  const visibleGhost = enabled && ghost?.key === ghostKey ? ghost.items : [];

  useEffect(() => {
    const frame = requestAnimationFrame(() => { setGhost(undefined); invalidate(); });
    return () => cancelAnimationFrame(frame);
  }, [ghostKey, invalidate]);

  useLayoutEffect(() => {
    const frame = model.parent;
    const ready = frame ? buildRingSurface(model, frame, { revision, bodyNodes, generatedPreview, scale, protectedZones, prohibitedZones })
      : { status: "unavailable" as const, reason: "INVALID_FRAME" as const };
    surface.current = ready;
    publishSurface(ready);
    return () => { if (ready.status === "ready") ready.dispose(); };
  }, [model, revision, bodyNodes, generatedPreview, scale, protectedZones, prohibitedZones]);

  const interact = useEffectEvent((ray: Ray, commit: boolean, canonical = false) => {
    if (!enabled) return;
    const current = surface.current;
    const hit = current.status === "ready" ? canonical ? current.cast(ray) : current.pick(ray) : undefined;
    const plan = planPlacement(current, hit, intent, placements, commit, placementRecords, engravingPlacements);
    if (commit) { setGhost(undefined); onCommit(plan); }
    else {
      setGhost(plan.status === "preview" ? { key: ghostKey, items: plan.additions } : undefined);
      onHover?.(plan);
    }
    invalidate();
  });

  useEffect(() => {
    if (!enabled || !sample) return;
    const id = requestAnimationFrame(() => interact(sample.ray, true, true));
    return () => cancelAnimationFrame(id);
  }, [enabled, sample]);

  const cameraCanvas = gl.domElement;
  useFrame(() => {
    if (process.env.NODE_ENV === "development") {
      cameraCanvas.setAttribute("data-geometry-camera", [...camera.position.toArray(), ...camera.quaternion.toArray()].map((value) => value.toFixed(5)).join(","));
      cameraCanvas.setAttribute("data-geometry-gpu", String(gl.info.memory.geometries));
      cameraCanvas.setAttribute("data-geometry-ghost", String(visibleGhost.length));
    }
  });
  useEffect(() => {
    if (!enabled) return;
    const ray = new Raycaster();
    const ndc = new Vector2();
    const threshold = 6;
    const pointers = new Set<number>();
    let press: { id: number; x: number; y: number } | undefined;
    let pending = 0;
    const clear = () => {
      cancelAnimationFrame(pending);
      setGhost(undefined);
      publishHover();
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
  }, [cameraCanvas, camera, enabled, invalidate]);

  const mm = generatedPreview ? undefined : scaleForRevision(scale, revision)?.mmPerModelUnit;
  return <group>
    <PlacedGemstones placements={placements.filter((placement) => sameGeometry(placement.revision, revision))} mm={mm}
      metalColor={metalColor} selectedId={selectedId} onSelect={enabled ? undefined : onSelect} />
    {visibleGhost.map((placement) => <GemPreview key={`preview-${placement.id}`} placement={placement} mm={mm} metalColor={metalColor} ghost />)}
  </group>;
}

export function PlacedGemstones({ placements, metalColor, mm, selectedId, onSelect }: {
  placements: readonly CustomPlacement[]; metalColor: string; mm?: number; selectedId?: string; onSelect?: (id: string) => void;
}) {
  return placements.map((placement) => <GemPreview key={placement.id} placement={placement} mm={mm} metalColor={metalColor}
    selected={placement.id === selectedId || Boolean(selectedId && placement.pairedWith === selectedId)} onSelect={onSelect} />);
}

function GemPreview({ placement, mm, ghost, metalColor, selected, onSelect }: {
  placement: CustomPlacement; mm?: number; ghost?: boolean; metalColor: string; selected?: boolean; onSelect?: (id: string) => void;
}) {
  const dim = stoneModelDimensions(placement.stone, mm);
  if (!dim || placement.setting === "flush") return null;
  const { width, length, depth } = dim;
  const angular = placement.stone.cut === "square";
  return <group position={placement.anchor.point} quaternion={placement.anchor.orientation}
    onClick={onSelect && ((event) => {
      if (event.delta > 5) return;
      event.stopPropagation();
      onSelect(placement.id);
    })}>
    <mesh scale={[width / 2, depth / 2, length / 2]} position-y={depth / 2 + .003}>
      {angular ? <octahedronGeometry args={[1, 0]} /> : <icosahedronGeometry args={[1, 1]} />}
      <meshPhysicalMaterial color={placement.stone.color} roughness={.14} metalness={.14} clearcoat={.9}
        envMapIntensity={1.35} emissive={selected ? "#dfb77f" : "#000000"} emissiveIntensity={selected ? .27 : 0}
        flatShading transparent={Boolean(ghost)} opacity={ghost ? .47 : 1} depthWrite={!ghost} />
    </mesh>
    {placement.setting === "rim" ? <mesh rotation-x={Math.PI / 2} position-y={.002} scale={[width, length, Math.min(width, length)]}>
      <torusGeometry args={[.45, .05, 8, 32]} />
      <meshStandardMaterial color={metalColor} roughness={.28} metalness={.76} transparent={Boolean(ghost)} opacity={ghost ? .36 : 1} depthWrite={!ghost} />
    </mesh> : [-1, 1].flatMap((x) => [-1, 1].map((z) =>
      <mesh key={`${x}:${z}`} position={[x * width * .34, depth * .28, z * length * .34]}>
        <cylinderGeometry args={[width * .065, width * .08, depth * .58, 8]} />
        <meshStandardMaterial color={metalColor} roughness={.28} metalness={.76} transparent={Boolean(ghost)} opacity={ghost ? .36 : 1} depthWrite={!ghost} />
      </mesh>))}
  </group>;
}
