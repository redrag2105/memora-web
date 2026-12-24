"use client";

import { useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { DoubleSide, Ray, Raycaster, Vector2, type Box3, type Group } from "three";
import { sameGeometry, type CustomPlacement } from "@/lib/design-geometry/custom-placement";
import { buildRingSurface, flushTableInset, type PhysicalScale, type RingSurface } from "@/lib/design-geometry/ring-surface";
import { planPlacement, type PlacementIntent, type PlacementPlan } from "@/lib/design-geometry/placement-operations";
import { effectiveStoneDimensions, scaleForRevision } from "@/lib/design-geometry/placement-scale";
import type { SurfaceEngraving } from "@/lib/design-geometry/surface-placements";
import { createFlushSeats } from "./flush-preview";
import { planEngraving, type EngravingPlan, type EngravingTool } from "@/lib/design-geometry/engraving-operations";
import { SurfaceEngravingPreview } from "./surface-engraving-preview";
import type { RecordingEnvelope } from "@/lib/soundwave-audio";

type Props = {
  model: Group;
  intent: PlacementIntent;
  placements: readonly CustomPlacement[];
  placementRecords?: readonly CustomPlacement[];
  placementCandidate?: Extract<PlacementPlan, { status: "preview" }>;
  engravingPlacements?: readonly SurfaceEngraving[];
  visibleEngravings?: readonly SurfaceEngraving[];
  engravingText?: (layout: string) => string | undefined;
  engravingRecording?: (layout: string) => RecordingEnvelope | undefined;
  engravingCandidate?: SurfaceEngraving;
  findVisibleEngraving?: Ref<() => EngravingPlan | undefined>;
  renderSurface?: RingSurface;
  engravingTool?: EngravingTool;
  dragPlacement?: { id: string; engraving?: EngravingTool };
  showDetails?: boolean;
  showPlacementIssue?: boolean;
  selectedEngravingId?: string;
  onEngravingSelect?: (id: string) => void;
  onEngravingCommit?: (plan: EngravingPlan) => void;
  onEngravingHover?: (plan?: EngravingPlan) => void;
  bodyNodes?: readonly string[];
  generatedPreview?: boolean;
  scale?: PhysicalScale;
  sampleFlush?: boolean;
  referenceDiameterMm?: number;
  estimatedMm?: number;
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

export function CustomGemstoneLayer({ model, intent, placements, bodyNodes, generatedPreview, scale, sampleFlush, referenceDiameterMm, estimatedMm, protectedZones, prohibitedZones, sample, placementCandidate,
  placementRecords = placements, engravingPlacements, visibleEngravings, engravingText, engravingRecording, engravingCandidate, findVisibleEngraving, renderSurface, engravingTool, dragPlacement, selectedEngravingId, onEngravingSelect, onEngravingCommit, onEngravingHover,
  onSurface, onCommit, onHover, selectedId, onSelect, showDetails = true, showPlacementIssue, enabled = true, metalColor = "#c9a878" }: Props) {
  const { camera, gl, invalidate } = useThree();
  const surface = useRef<RingSurface>({ status: "unavailable", reason: "NO_BODY" });
  const layer = useRef<Group>(null);
  const [seats] = useState(createFlushSeats);
  const [ghost, setGhost] = useState<{ key: string; items: CustomPlacement[] }>();
  const [markGhost, setMarkGhost] = useState<{ key: string; mark: SurfaceEngraving }>();
  const [placementIssue, setPlacementIssue] = useState<{ key: string; anchor: CustomPlacement["anchor"] }>();
  const publishSurface = useEffectEvent(onSurface);
  const clearHover = useEffectEvent(() => { onHover?.(); onEngravingHover?.(); });
  const revision = intent.revision;
  const ghostKey = JSON.stringify([enabled, revision, intent.stone, intent.setting, intent.moving, intent.snap, intent.symmetric,
    placements, placementRecords, engravingPlacements, engravingTool]);
  const visibleGhost = placementCandidate?.additions ?? ((enabled || dragPlacement) && ghost?.key === ghostKey ? ghost.items : undefined);
  const placedForDisplay = useMemo(() => placements.filter(({ id, revision: placedRevision }) =>
    sameGeometry(placedRevision, revision) && !placementCandidate?.replaced.includes(id)),
    [placements, placementCandidate, revision]);
  const markPreview = (engravingTool || dragPlacement?.engraving) && markGhost?.key === ghostKey ? markGhost.mark : engravingCandidate;

  useImperativeHandle(findVisibleEngraving, () => () => {
    if (!engravingTool || surface.current.status !== "ready") return;
    const eye = new Raycaster();
    const screen = new Vector2();
    camera.updateMatrixWorld();
    for (const distance of [.1, .2, .3, .4, .5, .6, .7, .8]) {
      for (let step = 0; step < 24; step++) {
        const angle = step * Math.PI / 12;
        eye.setFromCamera(screen.set(Math.cos(angle) * distance, Math.sin(angle) * distance), camera);
        const hit = surface.current.pick(eye.ray);
        if (!hit) continue;
        const plan = planEngraving(surface.current, hit, { ...engravingTool, snap: false }, placements, engravingPlacements ?? []);
        if (plan.status === "preview") return plan;
      }
    }
  }, [camera, engravingTool, placements, engravingPlacements]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => { setGhost(undefined); setMarkGhost(undefined); setPlacementIssue(undefined); invalidate(); });
    return () => cancelAnimationFrame(frame);
  }, [ghostKey, invalidate]);

  useLayoutEffect(() => {
    const frame = model.parent;
    const ready = frame ? buildRingSurface(model, frame, { revision, bodyNodes, generatedPreview, scale, sampleFlush, referenceDiameterMm, protectedZones, prohibitedZones })
      : { status: "unavailable" as const, reason: "INVALID_FRAME" as const };
    surface.current = ready;
    publishSurface(ready);
    const cleanup = ready.status === "ready" && ready.flushPreview ? seats.install(model, ready.bodyPaths) : undefined;
    return () => { cleanup?.(); if (ready.status === "ready") ready.dispose(); };
  }, [model, revision, bodyNodes, generatedPreview, scale, sampleFlush, referenceDiameterMm, protectedZones, prohibitedZones, seats]);

  useLayoutEffect(() => {
    const visible = showDetails ? [...placedForDisplay, ...(visibleGhost ?? []).filter((stone) => sameGeometry(revision, stone.revision))] : [];
    seats.update(model, surface.current, visible);
    invalidate();
  }, [seats, model, placedForDisplay, visibleGhost, revision, referenceDiameterMm, invalidate, showDetails]);

  const interact = useEffectEvent((ray: Ray, commit: boolean, canonical = false, dragging = false) => {
    if (!(enabled || dragging && dragPlacement)) return;
    const current = surface.current;
    const hit = current.status === "ready" ? canonical ? current.cast(ray) : current.pick(ray) : undefined;
    const markTool = dragging ? dragPlacement?.engraving : engravingTool;
    const showIssue = (blocked: boolean) => {
      if (showPlacementIssue) setPlacementIssue(blocked && hit ? { key: ghostKey, anchor: hit.anchor } : undefined);
    };
    if (markTool) {
      const plan = planEngraving(current, hit, markTool, placements, engravingPlacements ?? []);
      showIssue(plan.status === "blocked");
      if (commit) { setMarkGhost(undefined); onEngravingCommit?.(plan); }
      else {
        setMarkGhost(plan.status === "preview" ? { key: ghostKey, mark: plan.additions[0] } : undefined);
        onEngravingHover?.(plan);
      }
      invalidate();
      return;
    }
    const plan = planPlacement(current, hit, dragging ? { ...intent, moving: dragPlacement?.id, symmetric: false } : intent,
      placements, commit, placementRecords, engravingPlacements);
    showIssue(plan.status === "blocked");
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
  const dragId = dragPlacement?.id;
  useFrame(() => {
    if (process.env.NODE_ENV === "development") {
      cameraCanvas.setAttribute("data-geometry-camera", [...camera.position.toArray(), ...camera.quaternion.toArray()].map((value) => value.toFixed(5)).join(","));
      cameraCanvas.setAttribute("data-geometry-gpu", String(gl.info.memory.geometries));
      cameraCanvas.setAttribute("data-geometry-ghost", String(visibleGhost?.length ?? 0));
    }
  });
  useEffect(() => {
    if (!enabled && !dragId) return;
    const ray = new Raycaster();
    const ndc = new Vector2();
    const threshold = 6;
    const pointers = new Set<number>();
    let press: { id: number; x: number; y: number } | undefined;
    let drag: { id: number; x: number; y: number; moved: boolean } | undefined;
    let pending = 0;
    const clear = () => {
      cancelAnimationFrame(pending);
      setGhost(undefined);
      setMarkGhost(undefined);
      setPlacementIssue(undefined);
      clearHover();
      invalidate();
    };
    const aim = (x: number, y: number) => {
      const box = cameraCanvas.getBoundingClientRect();
      const u = (x - box.left) / box.width, v = (y - box.top) / box.height;
      if (u < 0 || u > 1 || v < 0 || v > 1 || !Number.isFinite(u + v)) return;
      camera.updateMatrixWorld();
      ray.setFromCamera(ndc.set(u * 2 - 1, 1 - v * 2), camera);
      return true;
    };
    const project = (x: number, y: number, commit: boolean, dragging = false) => {
      if (aim(x, y)) interact(ray.ray, commit, false, dragging);
      else clear();
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      if (!enabled) {
        if (drag || !dragId || event.pointerType === "touch" || !layer.current || !aim(event.clientX, event.clientY)) return;
        const selected = ray.intersectObject(layer.current, true).find(({ object }) =>
          object.userData.surfacePlacementId === dragId || object.parent?.userData.surfacePlacementId === dragId);
        const body = ray.intersectObject(model, true)[0];
        if (!selected || body && selected.distance > body.distance + .009) return;
        event.stopImmediatePropagation();
        cameraCanvas.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
        return;
      }
      pointers.add(event.pointerId);
      press = pointers.size === 1 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : undefined;
      clear();
    };
    const move = (event: PointerEvent) => {
      const { clientX: x, clientY: y } = event;
      if (!enabled) {
        if (drag?.id !== event.pointerId) return;
        event.stopImmediatePropagation();
        if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) <= threshold) return;
        drag.moved = true;
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(() => project(x, y, false, true));
        return;
      }
      if (press && Math.hypot(x - press.x, y - press.y) > threshold) press = undefined;
      if (pointers.size || event.buttons || event.pointerType === "touch") return;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => project(x, y, false));
    };
    const end = (event: PointerEvent) => {
      if (!enabled) {
        if (drag?.id !== event.pointerId) return;
        const moved = drag.moved;
        drag = undefined;
        event.stopImmediatePropagation();
        clear();
        if (moved && event.type === "pointerup") project(event.clientX, event.clientY, true, true);
        return;
      }
      pointers.delete(event.pointerId);
      if (event.type !== "pointerup") {
        if (press?.id === event.pointerId) press = undefined;
        clear();
        return;
      }
      if (press?.id !== event.pointerId) return;
      const distance = Math.hypot(event.clientX - press.x, event.clientY - press.y);
      press = undefined;
      if (distance <= threshold) project(event.clientX, event.clientY, true);
    };
    const cancelDrag = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !drag) return;
      const { id } = drag;
      drag = undefined;
      if (cameraCanvas.hasPointerCapture(id)) cameraCanvas.releasePointerCapture(id);
      clear();
      event.preventDefault();
    };
    const leave = () => {
      press = undefined;
      pointers.clear();
      clear();
    };
    cameraCanvas.addEventListener("pointerdown", down, true);
    cameraCanvas.addEventListener("pointermove", move);
    cameraCanvas.addEventListener("pointerup", end);
    cameraCanvas.addEventListener("pointercancel", end);
    cameraCanvas.addEventListener("lostpointercapture", end);
    cameraCanvas.addEventListener("pointerleave", leave);
    cameraCanvas.addEventListener("wheel", clear, { passive: true });
    window.addEventListener("keydown", cancelDrag);
    return () => {
      cameraCanvas.removeAttribute("data-geometry-camera");
      cameraCanvas.removeAttribute("data-geometry-gpu");
      cameraCanvas.removeAttribute("data-geometry-ghost");
      cancelAnimationFrame(pending);
      cameraCanvas.removeEventListener("pointerdown", down, true);
      cameraCanvas.removeEventListener("pointermove", move);
      cameraCanvas.removeEventListener("pointerup", end);
      cameraCanvas.removeEventListener("pointercancel", end);
      cameraCanvas.removeEventListener("lostpointercapture", end);
      cameraCanvas.removeEventListener("pointerleave", leave);
      cameraCanvas.removeEventListener("wheel", clear);
      window.removeEventListener("keydown", cancelDrag);
      if (drag && cameraCanvas.hasPointerCapture(drag.id)) cameraCanvas.releasePointerCapture(drag.id);
    };
  }, [cameraCanvas, camera, enabled, dragId, model, invalidate]);

  const mm = generatedPreview ? undefined : scaleForRevision(scale, revision)?.mmPerModelUnit;
  return <group ref={layer} visible={showDetails}>
    {enabled && !placementCandidate && placementIssue?.key === ghostKey && <group position={placementIssue.anchor.point} quaternion={placementIssue.anchor.orientation}>
      <mesh rotation-x={-Math.PI / 2} position-y={.004} raycast={() => null}>
        <ringGeometry args={[.020, .026, 24]} />
        <meshBasicMaterial color="#873438" side={DoubleSide} />
      </mesh>
    </group>}
    <PlacedGemstones placements={placedForDisplay} mm={mm} estimatedMm={estimatedMm} showFlush={sampleFlush}
      metalColor={metalColor} selectedId={selectedId} onSelect={enabled ? undefined : onSelect} />
    {visibleGhost?.map((placement) => <GemPreview key={`preview-${placement.id}`} placement={placement} mm={mm} estimatedMm={estimatedMm} showFlush={sampleFlush} metalColor={metalColor} ghost
      hoverTone={enabled ? placement.warnings.length ? "#e3a850" : "#4fbf8a" : undefined} />)}
    {renderSurface && visibleEngravings?.map((mark) => <SurfaceEngravingPreview key={mark.id} surface={renderSurface} mark={mark}
      text={engravingText?.(mark.layoutRevision)} recording={engravingRecording?.(mark.layoutRevision)}
      selected={mark.id === selectedEngravingId} onSelect={enabled ? undefined : onEngravingSelect} />)}
    {renderSurface && markPreview && <SurfaceEngravingPreview key="engraving-ghost" surface={renderSurface} mark={markPreview}
      text={engravingText?.(markPreview.layoutRevision)} recording={engravingRecording?.(markPreview.layoutRevision)} ghost />}
  </group>;
}

export function PlacedGemstones({ placements, metalColor, mm, estimatedMm, showFlush, selectedId, onSelect }: {
  placements: readonly CustomPlacement[]; metalColor: string; mm?: number; estimatedMm?: number; showFlush?: boolean; selectedId?: string; onSelect?: (id: string) => void;
}) {
  return placements.map((placement) => <GemPreview key={placement.id} placement={placement} mm={mm} estimatedMm={estimatedMm} showFlush={showFlush} metalColor={metalColor}
    selected={placement.id === selectedId || Boolean(selectedId && placement.pairedWith === selectedId)} onSelect={onSelect} />);
}

function GemPreview({ placement, mm, estimatedMm, showFlush, ghost, hoverTone, metalColor, selected, onSelect }: {
  placement: CustomPlacement; mm?: number; estimatedMm?: number; showFlush?: boolean; ghost?: boolean; hoverTone?: string; metalColor: string; selected?: boolean; onSelect?: (id: string) => void;
}) {
  const dim = effectiveStoneDimensions(placement.stone, mm, estimatedMm);
  const flush = placement.setting === "flush";
  if (!dim || flush && !showFlush) return null;
  const { width, length, depth } = dim;
  const angular = placement.stone.cut === "square";
  return <group position={placement.anchor.point} quaternion={placement.anchor.orientation}
    userData={ghost ? undefined : { surfacePlacementId: placement.id }}
    onClick={onSelect && ((event) => {
      if (event.delta > 5) return;
      event.stopPropagation();
      onSelect(placement.id);
    })}>
    <mesh scale={[width / 2, depth / 2, length / 2]} position-y={flush ? -depth * .45 - flushTableInset(depth) : depth / 2 + .003}
      rotation-y={flush && angular ? Math.PI / 4 : 0}>
      {flush ? <cylinderGeometry args={[angular ? 1.22 : .78, .26, .9, angular ? 4 : 24]} /> : angular ? <octahedronGeometry args={[1, 0]} /> : <icosahedronGeometry args={[1, 1]} />}
      <meshPhysicalMaterial color={hoverTone ?? placement.stone.color} roughness={.14} metalness={.14} clearcoat={.9}
        envMapIntensity={1.35} emissive={selected ? "#dfb77f" : "#000000"} emissiveIntensity={selected ? .27 : 0}
        flatShading transparent={Boolean(ghost)} opacity={ghost ? .58 : 1} depthWrite={!ghost} />
    </mesh>
    {flush ? null : placement.setting === "rim" ? <mesh rotation-x={Math.PI / 2} position-y={.002} scale={[width, length, Math.min(width, length)]}>
      <torusGeometry args={[.45, .05, 8, 32]} />
      <meshStandardMaterial color={metalColor} roughness={.28} metalness={.76} transparent={Boolean(ghost)} opacity={ghost ? .36 : 1} depthWrite={!ghost} />
    </mesh> : [-1, 1].flatMap((x) => [-1, 1].map((z) =>
      <mesh key={`${x}:${z}`} position={[x * width * .34, depth * .28, z * length * .34]}>
        <cylinderGeometry args={[width * .065, width * .08, depth * .58, 8]} />
        <meshStandardMaterial color={metalColor} roughness={.28} metalness={.76} transparent={Boolean(ghost)} opacity={ghost ? .36 : 1} depthWrite={!ghost} />
      </mesh>))}
  </group>;
}
