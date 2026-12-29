"use client";

import { memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Box3, Color, Group, Mesh, MeshStandardMaterial, OrthographicCamera, Quaternion, Sphere, Vector3, type Material, type Object3D, type PerspectiveCamera } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { normalizeRingObject } from "@/components/3d/prepare-ring-model";
import { bindStudioGemstoneSlots, isGemstoneSetting, showStudioGemstone } from "@/components/3d/studio-gemstone-model";
import { engravingNodeMatches, inspectStudioEngraving, makeStudioEngraving, type EngravingPreviewResult } from "@/components/3d/studio-engraving";
import { createStudioEngravingPreview } from "@/components/3d/studio-engraving-preview";
import { captureRingThumbnail, type FittedRingProjection } from "@/components/3d/ring-thumbnail-image";
import { classifySurfaceMesh } from "@/components/shop-3d/biometric-default-textures";
import type { GemstoneAnchorMetadata, GemstonePreview, GemstonePreviewResult } from "@/lib/catalog/gemstone-preview";
import type { EngravingAnchor, StudioEngravingArtwork } from "@/lib/catalog/studio-engraving";
import type { EngravingExampleKind } from "@/lib/engraving-examples";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { motionTiming } from "@/lib/motion";
import gsap from "gsap";
import { RingPointerControls, type RingViewFit } from "./ring-pointer-controls";

type AtelierLighting = boolean | "pavilion";
export type StudioLightPreset = "studio" | "jewelry" | "daylight";
type PreviewLightPreset = StudioLightPreset | "showroom";
export type StudioDisplayMode = "original" | "clay";
const lightPresets = {
  studio: { room: "#9297a0", key: 3, fill: 1.8, rim: 1.5, floor: .95, width: 3.6 },
  jewelry: { room: "#736862", key: 4.4, fill: .95, rim: 3.1, floor: .6, width: 1.7 },
  daylight: { room: "#c0b6a7", key: 2.9, fill: 1.4, rim: 1.15, floor: .75, width: 5.2 },
} as const;

const PreviewEnvironment = memo(function PreviewEnvironment({ onUnavailable, studio, portrait, atelierLighting, lightPreset }: {
  onUnavailable: () => void; studio?: boolean; portrait?: boolean; atelierLighting?: AtelierLighting; lightPreset?: PreviewLightPreset;
}) {
  const canvas = useThree((state) => state.gl.domElement);

  useEffect(() => {
    canvas.addEventListener("webglcontextlost", onUnavailable);
    return () => canvas.removeEventListener("webglcontextlost", onUnavailable);
  }, [canvas, onUnavailable]);

  if (portrait) return <Environment resolution={128}>
    <color attach="background" args={["#74665b"]} />
    <Lightformer intensity={3.4} position={[-3, 3, 1]} target={[0, 0, 0]} scale={[4, 5, 1]} />
    <Lightformer intensity={1.3} position={[2, 2, -3]} target={[0, 0, 0]} scale={[2, 4, 1]} />
    <Lightformer intensity={.9} position={[1, -2, 1]} target={[0, 0, 0]} scale={[4, 2, 1]} />
  </Environment>;

  // A neutral surround lifts the shank. Narrow dark cards keep polished edges
  // legible against the light account pages as the ring turns.
  if (lightPreset === "showroom") return <Environment resolution={128} frames={1}>
    <color attach="background" args={["#a6a9ad"]} />
    <Lightformer intensity={3.6} position={[2, 3, 2]} scale={[3.6, 5, 1]} />
    <Lightformer intensity={1.7} position={[-3, 1, 2]} scale={[2.4, 5, 1]} />
    <Lightformer intensity={2.8} position={[0, 2, -3]} scale={[5, 2, 1]} />
    <Lightformer intensity={1.45} position={[0, -3, 1]} scale={[6, 4, 1]} />
    <Lightformer intensity={2.2} position={[3, 0, -1]} scale={[1.3, 6, 1]} />
    <Lightformer intensity={.055} position={[0, -.6, 3]} scale={[8, 1.2, 1]} />
    <Lightformer intensity={.065} position={[-2, -.8, -2]} scale={[7, 1.2, 1]} />
  </Environment>;

  const pavilion = atelierLighting === "pavilion";
  const light = lightPreset ? lightPresets[lightPreset] : undefined;
  return (
    <Environment key={lightPreset ?? "default"} resolution={128}>
      <color attach="background" args={[light?.room ?? (pavilion ? "#bbbcbf" : atelierLighting ? "#828588" : studio ? "#9a9a9a" : "#737577")]} />
      <Lightformer intensity={light?.key ?? (pavilion ? 2.85 : 3)} position={pavilion ? [-3, 3, 2] : [2, 3, 2]}
        target={[0, 0, 0]} scale={light ? [light.width, 5, 1] : pavilion ? [3.8, 5, 1] : atelierLighting ? [3.5, 4, 1] : [3, 4, 1]} />
      <Lightformer intensity={light?.fill ?? (pavilion ? 1.55 : 1.6)} position={pavilion ? [3, 1, 2] : [-3, 1, 2]}
        target={[0, 0, 0]} scale={pavilion ? [2.4, 4, 1] : atelierLighting ? [1, 4, 1] : [1.5, 4, 1]} />
      <Lightformer intensity={light?.rim ?? (pavilion ? 2.1 : 2)} position={[0, 2, -3]} target={[0, 0, 0]} scale={[4, 2, 1]} />
      {studio && <Lightformer intensity={light?.floor ?? (pavilion ? 1 : atelierLighting ? 1.05 : 1.5)} position={[0, -3, 1]}
        target={[0, 0, 0]} scale={[5, 3, 1]} />}
    </Environment>
  );
});

type DesignLook = { modelUrl: string; metalColor: string; showGemstones: boolean };
type StudioModelLook = {
  displayMode?: StudioDisplayMode;
  renderSurfaceLayer?: (normalizedModel: Group) => ReactNode;
  metalTransitionSeconds?: number;
  previewRoughness?: number;
  gemstoneAnchorMetadata?: GemstoneAnchorMetadata;
  gemstones?: readonly GemstonePreview[];
  onGemstoneStatus?: (status: GemstonePreviewResult[]) => void;
  artwork?: StudioEngravingArtwork;
  clearMissingArtwork?: boolean;
  engravingAnchor?: EngravingAnchor | null;
  engravingKind?: EngravingExampleKind;
  engravingRingId?: string;
  onEngravingNormal?: (normal: Vector3 | undefined) => void;
  templateCode?: string;
  onEngravingStatus?: (result: EngravingPreviewResult) => void;
};

// Measure once per normalized model, around the same pivot used for orbiting.
// Keep the conservative box for animated or instanced meshes.
function studioRadius(group: Group, fallback: number) {
  group.updateMatrixWorld(true);
  const point = new Vector3();
  let squared = 0;
  let dynamic = false;
  group.traverseVisible((node) => {
    if (!(node instanceof Mesh)) return;
    const positions = node.geometry.getAttribute("position");
    if (!positions || "isSkinnedMesh" in node || "isInstancedMesh" in node || node.morphTargetInfluences?.length) {
      dynamic = true;
      return;
    }
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld);
      squared = Math.max(squared, point.lengthSq());
    }
  });
  return !dynamic && Number.isFinite(squared) && squared > 0 ? Math.sqrt(squared) : fallback;
}

function BaseRing({ modelUrl, metalColor, showGemstones, rotation, onReady, studio, pavilion = false, onBounds, metalTransitionSeconds = .3, previewRoughness, displayMode,
  gemstoneAnchorMetadata, gemstones, onGemstoneStatus, artwork, engravingAnchor, engravingKind, engravingRingId, onEngravingNormal,
  templateCode, onEngravingStatus, clearMissingArtwork, renderSurfaceLayer }: DesignLook & StudioModelLook & {
  rotation: number;
  onReady: () => void;
  studio?: boolean;
  pavilion?: boolean;
  onBounds?: (radius: number) => void;
}) {
  const { scene } = useLoader(GLTFLoader, modelUrl);
  const aspect = useThree(({ size }) => size.width / Math.max(size.height, 1));
  const invalidate = useThree(({ invalidate }) => invalidate);
  const engravingNodeName = engravingAnchor?.nodeName;
  const initialGemstones = pavilion ? false : showGemstones;
  const initialEngravingNode = pavilion ? undefined : engravingNodeName;
  const { group, materials, radius, switchableNodes } = useMemo(() => {
    const group = new Group();
    const materials = new Map<MeshStandardMaterial, MeshStandardMaterial>();
    const switchableNodes = new Map<Mesh, { authoredVisible: boolean; surface: boolean }>();
    group.add(scene.clone(true));
    group.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const isEngravingNode = Boolean(initialEngravingNode && engravingNodeMatches(node, initialEngravingNode));
      const surface = Boolean(studio && classifySurfaceMesh(node.name));
      const gem = node.name.toLowerCase().includes("gem");
      if (pavilion && (surface || gem)) switchableNodes.set(node, { authoredVisible: node.visible, surface });
      if (!isEngravingNode && surface) {
        node.visible = false;
        if (!pavilion) return;
      }
      if (!isEngravingNode && gem) {
        if (!initialGemstones) node.visible = false;
        if (!studio || !isGemstoneSetting(node.name)) return;
      }
      const withMetalColor = (source: Material) => {
        if (!(source instanceof MeshStandardMaterial)) return source;
        const cached = materials.get(source);
        if (cached) return cached;
        const colored = source.clone();
        colored.roughness = studio ? pavilion ? Math.max(.23, Math.min(.32, source.roughness)) : .24 : Math.max(colored.roughness, .2);
        if (studio) {
          colored.metalness = pavilion ? Math.max(.92, source.metalness) : .87;
          colored.envMapIntensity = pavilion ? 1.06 : 1.15;
        }
        materials.set(source, colored);
        return colored;
      };
      node.material = Array.isArray(node.material) ? node.material.map(withMetalColor) : withMetalColor(node.material);
    });
    normalizeRingObject(group);
    const radius = new Box3().setFromObject(group).getBoundingSphere(new Sphere()).radius;
    return { group, materials, radius: pavilion ? studioRadius(group, radius) : radius, switchableNodes };
  }, [scene, initialGemstones, studio, pavilion, initialEngravingNode]);

  const baseVisibility = useMemo(() => {
    const visibility = new Map<Object3D, boolean>();
    for (const [node, { authoredVisible, surface }] of switchableNodes) {
      const engraving = engravingNodeName && engravingNodeMatches(node, engravingNodeName);
      visibility.set(node, authoredVisible && Boolean(engraving || !surface && showGemstones));
    }
    return visibility;
  }, [switchableNodes, engravingNodeName, showGemstones]);

  const slots = useMemo(() => studio ? bindStudioGemstoneSlots(group, gemstoneAnchorMetadata) : undefined, [group, gemstoneAnchorMetadata, studio]);
  const displayedStones = useRef(new Map<number, { identity: string; preview: ReturnType<typeof showStudioGemstone> }>());
  useLayoutEffect(() => {
    const installed = displayedStones.current;
    return () => { installed.forEach(({ preview }) => preview.clear?.()); installed.clear(); };
  }, [slots]);
  useLayoutEffect(() => {
    if (!slots) return;
    const installed = displayedStones.current;
    const selections = gemstones ?? [];
    const keepFootprint = selections.length > 1;
    const requested = new Map(selections.map((stone) => [stone.slotNumber, { stone, identity: JSON.stringify([keepFootprint, stone]) }]));
    let changed = false;
    for (const [number, current] of installed) {
      if (requested.get(number)?.identity === current.identity) continue;
      current.preview.clear?.();
      installed.delete(number);
      changed = true;
    }
    // Slot previews own the visibility of their mounted stones and settings.
    const mounted = new Set<Mesh>();
    if (baseVisibility.size) {
      for (const [number, { preview }] of installed) {
        const slot = slots.slots.get(number);
        if (preview.status !== "unavailable" && slot) {
          mounted.add(slot.stone);
          slot.settings.forEach((mesh) => mounted.add(mesh));
        }
      }
      for (const [node, visible] of baseVisibility) {
        if (!(node instanceof Mesh) || mounted.has(node) || node.visible === visible) continue;
        node.visible = visible;
        invalidate();
      }
    }
    // Keep each stone within the original seated footprint when neighboring stones are also visible.
    for (const [number, { stone, identity }] of requested) {
      if (installed.has(number)) continue;
      installed.set(number, { identity, preview: showStudioGemstone(slots, stone, keepFootprint) });
      changed = true;
    }
    onGemstoneStatus?.(Array.from(installed, ([slotNumber, { preview }]) => preview.status === "unavailable"
      ? { status: preview.status, slotNumber, reason: preview.reason }
      : { status: preview.status, slotNumber }));
    if (changed) invalidate();
  }, [baseVisibility, slots, gemstones, onGemstoneStatus, invalidate]);

  const engraving = useMemo(() => studio && engravingRingId && templateCode && engravingKind && engravingAnchor !== null
    ? inspectStudioEngraving(group, templateCode, engravingKind, engravingAnchor, (node) => baseVisibility.get(node) ?? node.visible) : undefined,
  [group, studio, engravingRingId, templateCode, engravingKind, engravingAnchor, baseVisibility]);
  const engravingPreview = useMemo(() => engraving?.surface && createStudioEngravingPreview(engraving.surface.mesh, invalidate),
    [engraving, invalidate]);
  useLayoutEffect(() => {
    if (!onEngravingNormal) return;
    const mesh = engraving?.surface?.mesh;
    const normals = mesh?.geometry.getAttribute("normal");
    if (!mesh || !normals?.count || engravingAnchor?.surfaceType !== "PLANE") {
      onEngravingNormal(undefined);
      return;
    }
    mesh.updateWorldMatrix(true, false);
    const normal = new Vector3().fromBufferAttribute(normals, 0).transformDirection(mesh.matrixWorld);
    if (normal.dot(new Box3().setFromObject(mesh).getCenter(new Vector3())) < 0) normal.negate();
    onEngravingNormal(normal.lengthSq() ? normal : undefined);
  }, [engraving, engravingAnchor?.surfaceType, onEngravingNormal]);
  useLayoutEffect(() => () => engravingPreview?.clear(), [engravingPreview]);
  useLayoutEffect(() => {
    if (!artwork || engravingAnchor === null) {
      if (clearMissingArtwork) engravingPreview?.clear();
      return;
    }
    const surface = engraving?.surface;
    if (!surface || !engravingPreview) {
      onEngravingStatus?.({ status: "unavailable", reason: engraving?.reason ?? "MISSING_ENGRAVING_SURFACE" });
      return;
    }
    const draft = artwork.placement;
    const locked = artwork.lockedPlacement;
    const origin = surface.uvOriginMm;
    const unit = surface.mmPerUvUnit;
    if (locked && !origin) {
      onEngravingStatus?.({ status: "unavailable", reason: "INVALID_PLACEMENT_METADATA" });
      return;
    }
    const target = locked && origin ? { ...surface,
      center: [(locked.centerUMm - origin[0]) / unit, 1 - (locked.centerVMm - origin[1]) / unit] as const,
      size: [locked.widthMm / unit, locked.heightMm / unit] as const,
      rotation: -locked.rotationDeg * Math.PI / 180,
    } : draft ? { ...surface,
      center: [surface.center[0] + draft.offsetUMm / surface.mmPerUvUnit, surface.center[1] - draft.offsetVMm / surface.mmPerUvUnit] as const,
      size: [draft.sizeMm / surface.mmPerUvUnit, draft.sizeMm / surface.mmPerUvUnit] as const,
      rotation: surface.rotation - draft.rotationDeltaDeg * Math.PI / 180,
    } : surface;
    void engravingPreview.update((signal) => makeStudioEngraving(artwork.sampleSvg, target, signal),
      (result) => onEngravingStatus?.(result));
    return () => engravingPreview.cancel();
  }, [artwork, engraving, engravingAnchor, engravingPreview, onEngravingStatus, clearMissingArtwork]);

  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);

  const painted = useRef<typeof materials | null>(null);
  const materialDefaults = useMemo(() => Array.from(materials, ([source, material]) => ({
    source, material, roughness: material.roughness, metalness: material.metalness, envMapIntensity: material.envMapIntensity,
  })), [materials]);
  useLayoutEffect(() => {
    const target = new Color(displayMode === "clay" ? "#c1b1a0" : metalColor);
    const color = materials.values().next().value?.color.clone();
    const animate = !displayMode && color && studio && painted.current === materials && !prefersReducedMotion();
    painted.current = materials;
    const properties = materialDefaults.map(({ source, material, roughness, metalness, envMapIntensity }) => {
      material.metalness = displayMode === "original" ? source.metalness : displayMode === "clay" ? .05 : metalness;
      material.envMapIntensity = displayMode === "original" ? source.envMapIntensity : displayMode === "clay" ? .55 : envMapIntensity;
      const map = displayMode === "clay" ? null : source.map;
      if (material.map !== map) { material.map = map; material.needsUpdate = true; }
      const targetRoughness = displayMode === "original" ? source.roughness : displayMode === "clay" ? .74 : previewRoughness ?? roughness;
      return { source, material, from: material.roughness, to: targetRoughness };
    });
    const paint = (value: Color, progress = 1) => {
      for (const { source, material, from, to } of properties) {
        material.color.copy(displayMode === "original" ? source.color : value);
        material.roughness = from + (to - from) * progress;
      }
      invalidate();
    };
    if (!color || !animate) { paint(target); return; }
    const tween = gsap.to(color, { r: target.r, g: target.g, b: target.b, duration: metalTransitionSeconds,
      ease: "power2.out", onUpdate() { paint(color, this.ratio); } });
    return () => { tween.kill(); };
  }, [materials, metalColor, displayMode, studio, invalidate, metalTransitionSeconds, materialDefaults, previewRoughness]);

  useLayoutEffect(() => {
    if (radius > 0) onBounds?.(radius * (studio ? 1 : Math.min(1, aspect * 1.15)));
  }, [aspect, onBounds, radius, studio]);

  useEffect(() => {
    onReady();
  }, [onReady]);

  return (
    <group rotation={studio ? [0, 0, 0] : [-0.15, rotation, 0]} scale={studio ? 1 : Math.min(1, aspect * 1.15)} dispose={renderSurfaceLayer ? undefined : null}>
      <primitive object={group} />
      {renderSurfaceLayer?.(group)}
    </group>
  );
}

export type StudioViewCommand = { action: "in" | "out" | "reset" | "left" | "right" | "up" | "down" | "front" | "side" | "perspective" };
const viewDirection = new Vector3(1.45, 1, 1.8).normalize();
const viewCenter = new Vector3();

function StudioView({ modelUrl, metalColor, autoRotate, command, onReady, showGemstones = false, pageScroll, wheelZoom = !pageScroll, rotationSpeed = .24, onInteraction, engravingFocus, pavilion = false, lockOrbit, initialOrbit,
  ...look }: StudioModelLook & {
  modelUrl: string;
  metalColor: string;
  autoRotate: boolean;
  command?: StudioViewCommand;
  onReady: () => void;
  showGemstones?: boolean;
  pageScroll?: boolean;
  wheelZoom?: boolean;
  rotationSpeed?: number;
  onInteraction?: () => void;
  engravingFocus?: string;
  pavilion?: boolean;
  lockOrbit?: boolean;
  initialOrbit?: readonly [azimuth: number, roll: number];
}) {
  const dragging = useRef(false);
  const camera = useThree(({ camera }) => camera) as PerspectiveCamera;
  const aspect = useThree(({ size }) => size.width / Math.max(size.height, 1));
  const invalidate = useThree(({ invalidate }) => invalidate);
  const fit = useRef<RingViewFit>({ radius: 0, distance: 0 });
  const previousCommand = useRef(command);
  const lastFocus = useRef<string>(undefined);
  const direction = useRef<{ kind: StudioModelLook["engravingKind"]; normal?: Vector3 }>(undefined);
  const focusTween = useRef<gsap.core.Tween>(undefined);
  const stopFocus = useCallback(() => {
    focusTween.current?.kill();
    focusTween.current = undefined;
  }, []);
  const aimAtEngraving = useCallback(() => {
    if (!engravingFocus) { stopFocus(); return; }
    if (lastFocus.current === engravingFocus || direction.current?.kind !== look.engravingKind) return;
    const normal = direction.current?.normal;
    if (!normal || !fit.current.distance || dragging.current) return;
    lastFocus.current = engravingFocus;
    if (prefersReducedMotion()) return;
    stopFocus();
    const distance = camera.position.length();
    const start = camera.position.clone().normalize();
    const target = start.clone().multiplyScalar(.42).addScaledVector(normal, .95).normalize();
    if (start.angleTo(target) < .12) return;
    const cursor = { progress: 0 };
    focusTween.current = gsap.to(cursor, {
      progress: 1, duration: .53, ease: "power3.out",
      onUpdate: () => {
        camera.position.lerpVectors(start, target, cursor.progress).setLength(distance);
        camera.lookAt(viewCenter);
        invalidate();
      },
    });
  }, [camera, engravingFocus, invalidate, look.engravingKind, stopFocus]);
  const receiveNormal = useCallback((normal: Vector3 | undefined) => {
    direction.current = { kind: look.engravingKind, normal };
    aimAtEngraving();
  }, [aimAtEngraving, look.engravingKind]);
  useLayoutEffect(() => { aimAtEngraving(); }, [aimAtEngraving]);
  useEffect(() => stopFocus, [stopFocus]);
  const handleInteraction = useCallback(() => { stopFocus(); onInteraction?.(); }, [onInteraction, stopFocus]);
  useFrame((_, elapsed) => {
    if (autoRotate && !dragging.current) {
      camera.position.applyAxisAngle(camera.up, Math.min(elapsed, 0.05) * rotationSpeed);
      camera.lookAt(viewCenter);
    }
  }, -2);

  const fitRing = useMemo(() => (bounds: number) => {
    const vertical = camera.fov * Math.PI / 360;
    // Fit the projected sphere within 72% width and 84% height at neutral zoom.
    const span = pavilion ? Math.min(.84, .72 * aspect) : Math.min(1, aspect);
    const halfAngle = Math.atan(Math.tan(vertical) * Math.max(.05, span));
    const distance = (pavilion ? 1 : 1.08) * bounds / Math.sin(halfAngle);
    if (!fit.current.distance) {
      camera.position.copy(viewDirection);
      if (initialOrbit) {
        camera.up.set(0, 1, 0);
        camera.position.applyAxisAngle(camera.up, initialOrbit[0]);
        camera.up.applyAxisAngle(camera.position, initialOrbit[1]);
      }
      camera.position.multiplyScalar(distance);
    } else camera.position.multiplyScalar(distance / fit.current.distance);
    fit.current = { radius: bounds, distance };
    camera.lookAt(viewCenter);
    invalidate();
  }, [aspect, camera, initialOrbit, invalidate, pavilion]);

  useLayoutEffect(() => {
    const distanceFit = fit.current.distance;
    if (!command || previousCommand.current === command || !distanceFit) return;
    previousCommand.current = command;
    stopFocus();
    if (command.action === "reset") {
      camera.position.copy(viewDirection).multiplyScalar(distanceFit);
      camera.up.set(0, 1, 0);
    } else if (command.action === "in" || command.action === "out") {
      const scale = command.action === "in" ? 0.82 : 1.22;
      const distance = Math.min(distanceFit * 1.65, Math.max(distanceFit * 0.67, camera.position.length() * scale));
      camera.position.setLength(distance);
    } else if (command.action === "front" || command.action === "side" || command.action === "perspective") {
      const start = camera.position.clone().normalize();
      const target = command.action === "front" ? new Vector3(0, 0, 1) : command.action === "side" ? new Vector3(1, 0, 0) : viewDirection;
      const distance = camera.position.length();
      camera.up.set(0, 1, 0);
      if (prefersReducedMotion() || start.angleTo(target) < .01) camera.position.copy(target).setLength(distance);
      else {
        const cursor = { progress: 0 };
        const rotation = new Quaternion().setFromUnitVectors(start, target);
        const blended = new Quaternion();
        focusTween.current = gsap.to(cursor, { progress: 1, duration: motionTiming.expressive / 1000, ease: "power2.out", onUpdate: () => {
          camera.position.copy(start).applyQuaternion(blended.identity().slerp(rotation, cursor.progress)).setLength(distance);
          camera.lookAt(viewCenter);
          invalidate();
        } });
      }
    } else {
      const horizontal = command.action === "left" || command.action === "right";
      const axis = horizontal ? camera.up : camera.getWorldDirection(new Vector3()).cross(camera.up).normalize();
      const angle = command.action === "left" || command.action === "down" ? -0.15 : 0.15;
      camera.position.applyAxisAngle(axis, angle);
      if (!horizontal) camera.up.applyAxisAngle(axis, angle);
    }
    camera.lookAt(viewCenter);
    invalidate();
  }, [camera, command, invalidate, stopFocus]);

  return <>
    {!lockOrbit && <RingPointerControls fit={fit} dragging={dragging} viewCommand={command} wheelZoom={wheelZoom} pageScroll={pageScroll} onInteraction={handleInteraction} />}
    <BaseRing modelUrl={modelUrl} showGemstones={showGemstones} metalColor={metalColor} metalTransitionSeconds={pavilion ? motionTiming.fast / 1000 : .24} rotation={0} studio pavilion={pavilion} onBounds={fitRing} onReady={onReady}
      {...look} onEngravingNormal={receiveNormal} />
  </>;
}

export function preloadStudioModel(modelUrl: string) {
  useLoader.preload(GLTFLoader, modelUrl);
}

export function clearStudioModelLoad(modelUrl: string) {
  useLoader.clear(GLTFLoader, modelUrl);
}

type Snapshot = { id: number; ready: boolean; azimuth?: number; fittedProjection?: FittedRingProjection; onCapture: (blob: Blob | null) => void };

function StudioSnapshot({ ready, azimuth, fittedProjection, onCapture }: Snapshot) {
  const taken = useRef(false);
  const requestFrame = useThree(({ invalidate }) => invalidate);
  useLayoutEffect(() => {
    if (ready) requestFrame();
  }, [ready, requestFrame]);
  useFrame(({ gl, scene, camera, invalidate }) => {
    if (taken.current || !ready) return;
    if (!scene.environment) { invalidate(); return; }
    taken.current = true;
    try {
      const viewpoint = fittedProjection ? fittedCamera(fittedProjection) : azimuth ? camera.clone() : camera;
      if (!fittedProjection && azimuth) {
        viewpoint.position.applyAxisAngle(camera.up, azimuth * Math.PI / 180);
        viewpoint.lookAt(viewCenter);
      }
      gl.render(scene, viewpoint);
      captureRingThumbnail(gl.domElement, onCapture, Boolean(fittedProjection));
    } catch { onCapture(null); }
  });
  // The photographed finger supplies the color. This mesh only hides ring surfaces behind it.
  return fittedProjection && <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, fittedProjection.fingerOffsetY, 0]} renderOrder={-10}>
    <cylinderGeometry args={[fittedProjection.fingerRadius, fittedProjection.fingerRadius, 2, 48]} />
    <meshBasicMaterial colorWrite={false} />
  </mesh>;
}

function fittedCamera({ viewpoint, span }: FittedRingProjection) {
  const half = span / 2;
  const camera = new OrthographicCamera(-half, half, half, -half, .1, 20);
  camera.position.set(...viewpoint).normalize().multiplyScalar(4);
  camera.up.set(0, 0, 1);
  camera.lookAt(viewCenter);
  return camera;
}

export function StudioRingCanvas({ modelUrl, metalColor, autoRotate, command, onReady, onUnavailable, snapshot, pageScroll, rotationSpeed, onInteraction, atelierLighting, engravingFocus,
  preserveView, lockOrbit, lightPreset, renderPaused = false, transformedParent, initialOrbit, frameRef, ...look }: StudioModelLook & {
  modelUrl: string;
  metalColor: string;
  autoRotate: boolean;
  showGemstones?: boolean;
  command?: StudioViewCommand;
  onReady: () => void;
  onUnavailable: () => void;
  snapshot?: Snapshot;
  pageScroll?: boolean;
  wheelZoom?: boolean;
  rotationSpeed?: number;
  onInteraction?: () => void;
  atelierLighting?: AtelierLighting;
  lightPreset?: PreviewLightPreset;
  engravingFocus?: string;
  preserveView?: boolean;
  lockOrbit?: boolean;
  renderPaused?: boolean;
  /** Measure the layout size before a parent scales the shared canvas between views. */
  transformedParent?: boolean;
  /** Optional one-shot copy of the current camera pose for a product handoff. */
  frameRef?: { current: (() => HTMLCanvasElement | undefined) | null };
  /** Starting orbit in radians for grouped product views. */
  initialOrbit?: readonly [azimuth: number, roll: number];
}) {
  const frameloop = renderPaused ? "never" : autoRotate ? "always" : "demand";
  return <Canvas camera={{ position: [1.45, 1, 1.8], fov: 40, near: 0.05, far: 100 }}
    onCreated={frameRef ? ({ get }) => {
      frameRef.current = () => {
        const { gl, scene, camera } = get();
        if (gl.getContext().isContextLost()) return;
        // The WebGL drawing buffer is discarded between frames. Render only on
        // handoff, with no preserveDrawingBuffer cost during normal rotation.
        const frame = document.createElement("canvas");
        frame.width = gl.domElement.width;
        frame.height = gl.domElement.height;
        const ctx = frame.getContext("2d");
        if (!ctx || !frame.width || !frame.height) return;
        gl.render(scene, camera);
        ctx.drawImage(gl.domElement, 0, 0);
        return frame;
      };
    } : undefined}
    resize={transformedParent ? { offsetSize: true } : undefined}
    dpr={snapshot ? 1 : [1, 1.5]} frameloop={frameloop} gl={{ antialias: true, alpha: true }}
    className={pageScroll ? "touch-pan-y touch-pinch-zoom [&_canvas]:touch-pan-y! [&_canvas]:touch-pinch-zoom!" : "touch-none [&_canvas]:touch-none!"}>
    <PreviewEnvironment studio portrait={snapshot?.fittedProjection?.lighting === "portrait"} atelierLighting={atelierLighting && !snapshot}
      lightPreset={!snapshot ? lightPreset : undefined} onUnavailable={onUnavailable} />
    <Suspense fallback={null}>
      <StudioView key={snapshot?.id ?? (preserveView ? "shared-view" : modelUrl)} modelUrl={modelUrl} metalColor={metalColor} autoRotate={autoRotate} command={command} onReady={onReady}
        pageScroll={pageScroll} rotationSpeed={rotationSpeed} onInteraction={onInteraction} engravingFocus={engravingFocus}
        pavilion={atelierLighting === "pavilion" && !snapshot} lockOrbit={lockOrbit} initialOrbit={initialOrbit} {...look} />
    </Suspense>
    {snapshot && <StudioSnapshot key={snapshot.id} {...snapshot} />}
  </Canvas>;
}

export function PublicRingCanvas({ modelUrl, metalColor, showGemstones, rotation, onReady, onUnavailable }: DesignLook & {
  rotation: number;
  onReady: () => void;
  onUnavailable: () => void;
}) {
  const fit = useRef<RingViewFit>({ radius: 0, distance: 0 });
  const onBounds = useMemo(() => (radius: number) => { fit.current.radius = radius; }, []);
  return (
    <Canvas
      camera={{ position: [1.45, 1.05, 1.8], fov: 41 }}
      dpr={[1, 1.5]}
      frameloop="demand"
      onCreated={({ camera }) => camera.lookAt(viewCenter)}
      className="touch-none [&_canvas]:touch-none!"
    >
      <Suspense fallback={null}>
        <PreviewEnvironment onUnavailable={onUnavailable} />
        <BaseRing modelUrl={modelUrl} metalColor={metalColor} showGemstones={showGemstones} rotation={rotation} onReady={onReady} onBounds={onBounds} />
      </Suspense>
      <RingPointerControls fit={fit} />
    </Canvas>
  );
}
