"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import {
  Color, DirectionalLight, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PerspectiveCamera,
  SRGBColorSpace, Texture, type Material,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { normalizeRingObject } from "@/components/3d/prepare-ring-model";
import { bindStudioGemstoneSlots, isGemstoneSetting, showStudioGemstone } from "@/components/3d/studio-gemstone-model";
import { inspectStudioEngraving, makeStudioEngraving } from "@/components/3d/studio-engraving";
import { bindStudioRelief } from "@/components/3d/studio-engraving-relief";
import { studioSampleResponse } from "@/lib/catalog/studio-engraving";
import { gsap } from "@/lib/gsap-setup";
import type { AtelierFinish, AtelierForm, AtelierSelection } from "./atelier-materials";

export type AtelierOrbit = { yaw: number; pitch: number; dragging: boolean; invalidate?: () => void };

type SculptureProps = {
  selection: AtelierSelection;
  requested?: AtelierSelection;
  orbit: RefObject<AtelierOrbit>;
  reduced: boolean;
  theme: "light" | "dark";
  onReady: (formId: string) => void;
  onModelError: (formId: string) => void;
  onContextLoss: () => void;
  onDetail: (status: string) => void;
  onInvalidate: (invalidate?: () => void) => void;
};

async function loadModel(form: AtelierForm, signal: AbortSignal) {
  const response = await fetch(form.url, { signal, redirect: "error" });
  if (!response.ok) throw new Error("Atelier model unavailable");
  const bytes = await response.arrayBuffer();
  signal.throwIfAborted();
  const length = new DataView(bytes).getUint32(12, true);
  const manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)));
  if (manifest.buffers?.some(({ uri }: { uri?: string }) => uri) || manifest.images?.some(({ uri }: { uri?: string }) => uri)) {
    throw new Error("Atelier model must be self-contained");
  }
  const { scene } = await new GLTFLoader().parseAsync(bytes, "");
  // Brushed areas are authored rougher than polished ones; keep that split as an offset.
  const metal = new Map<MeshStandardMaterial, number>();
  const geometry = new Set<Mesh["geometry"]>(), materials = new Set<Material>(), textures = new Set<Texture>();
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    geometry.add(node.geometry);
    if (/^GEMSTONE(?:_|$)/i.test(node.name) || isGemstoneSetting(node.name)) node.visible = false;
    for (const material of [node.material].flat()) {
      materials.add(material);
      Object.values(material).forEach((value) => { if (value instanceof Texture) textures.add(value); });
      if (material instanceof MeshStandardMaterial && !/^GEMSTONE(?:_|$)/i.test(node.name)) {
        metal.set(material, material.roughness >= .24 ? .09 : 0);
      }
    }
  });
  const dispose = () => {
    geometry.forEach((item) => item.dispose());
    materials.forEach((item) => item.dispose());
    textures.forEach((item) => { item.dispose(); if (item.image instanceof ImageBitmap) item.image.close(); });
  };
  if (signal.aborted || !metal.size) { dispose(); throw new Error("Atelier metal surfaces unavailable"); }
  normalizeRingObject(scene, 2.56);
  const gems = bindStudioGemstoneSlots(scene, form.ring.gemstoneAnchorMetadata);
  return { scene, metal, gems, dispose, form };
}

type Model = Awaited<ReturnType<typeof loadModel>>;

const alloy = (finish: AtelierFinish) => new Color().setStyle(finish.reflectance, SRGBColorSpace);

function paintMetal(model: Model, finish: AtelierFinish) {
  const color = alloy(finish);
  for (const [material, offset] of model.metal) {
    material.color.copy(color);
    material.metalness = 1;
    material.roughness = finish.roughness + offset;
    material.envMapIntensity = 1;
  }
}

function fitCamera(camera: PerspectiveCamera, width: number, height: number) {
  camera.zoom = Math.min(1.22, width / Math.max(height, 1) * 1.08);
  camera.updateProjectionMatrix();
}

const settleEase = "power3.out";

function Ring({ selection, requested, orbit, reduced, theme, onReady, onModelError, onContextLoss, onDetail, onInvalidate }: SculptureProps) {
  const { invalidate, size, gl, camera, scene } = useThree();
  const userView = useRef<Group>(null);
  const heroView = useRef<Group>(null);
  const product = useRef<Group>(null);
  const sweep = useRef<DirectionalLight>(null);
  const key = useRef<DirectionalLight>(null);
  const gemLight = useRef<DirectionalLight>(null);
  const cache = useRef(new Map<string, Promise<Model>>());
  const [asset, setAsset] = useState<Model>();
  const painted = useRef<Model | undefined>(undefined);
  const target = requested?.form ?? selection.form;
  const shown = requested?.form.templateId === asset?.form.templateId && requested ? requested : selection;
  const artworkSurface = useRef<{ mesh: Mesh; base: Material } | undefined>(undefined);
  const light = useRef({ studio: 1 });

  useEffect(() => {
    const models = cache.current;
    return () => { models.forEach((model) => void model.then(({ dispose }) => dispose(), () => undefined)); models.clear(); };
  }, []);

  // Studio level: the environment, key and rim follow one value so a change of form can dim
  // the room, swap the piece in the low light and bring the light back across it.
  const applyStudio = (value: number) => {
    light.current.studio = value;
    scene.environmentIntensity = value;
    if (key.current) key.current.intensity = 1.25 * value;
    invalidate();
  };

  useEffect(() => {
    if (asset?.form.templateId === target.templateId) {
      // A request withdrawn mid-dim returns the room to full light.
      if (light.current.studio >= 1) return;
      const restore = gsap.to(light.current, { studio: 1, duration: .6, ease: "power2.out", onUpdate: () => applyStudio(light.current.studio) });
      if (product.current) gsap.to(product.current.scale, { x: 1, y: 1, z: 1, duration: .6, ease: settleEase });
      return () => { restore.kill(); };
    }
    const models = cache.current;
    let pending = models.get(target.templateId);
    if (!pending) {
      pending = loadModel(target, AbortSignal.timeout(16000));
      models.set(target.templateId, pending);
      pending.catch(() => models.delete(target.templateId));
    }
    let live = true;
    const dim = asset && !reduced
      ? gsap.to(light.current, { studio: .32, duration: .42, ease: "power2.inOut", onUpdate: () => applyStudio(light.current.studio) })
      : undefined;
    if (asset && product.current && !reduced) gsap.to(product.current.scale, { x: .985, y: .985, z: .985, duration: .42, ease: "power2.inOut" });
    void pending.then((model) => {
      if (!live) return;
      const swap = () => { if (live) setAsset(model); };
      if (dim?.isActive()) dim.eventCallback("onComplete", swap);
      else swap();
    }, () => { if (live) onModelError(target.templateId); });
    return () => { live = false; dim?.kill(); };
    // applyStudio only writes refs and the scene; the effect follows the requested form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, onModelError, reduced]);

  useEffect(() => {
    if (!asset) return;
    const frame = requestAnimationFrame(() => onReady(asset.form.templateId));
    return () => cancelAnimationFrame(frame);
  }, [asset, onReady]);

  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onContextLoss);
    return () => canvas.removeEventListener("webglcontextlost", onContextLoss);
  }, [gl, onContextLoss]);

  useLayoutEffect(() => {
    onInvalidate(invalidate);
    return () => onInvalidate();
  }, [onInvalidate, invalidate]);

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    fitCamera(camera, size.width, size.height);
    invalidate();
  }, [camera, size.width, size.height, invalidate]);

  useFrame(() => {
    const { pitch, yaw } = orbit.current;
    userView.current?.rotation.set(pitch, yaw, 0, "YXZ");
  });

  // Reveal and Material Sweep. A new form arrives in the dimmed studio and the light returns
  // with a soft sweep across it; a new metal blends its color under the same sweep.
  const { finish } = shown;
  useLayoutEffect(() => {
    if (!asset || !sweep.current || !product.current) return;
    const beam = sweep.current, model = product.current;
    const color = alloy(finish);
    const changedForm = painted.current !== asset;
    painted.current = asset;
    if (changedForm || reduced) paintMetal(asset, finish);
    if (reduced) {
      model.scale.setScalar(1);
      model.rotation.y = 0;
      beam.intensity = 0;
      applyStudio(1);
      return;
    }
    const starts = Array.from(asset.metal.keys(), (material) => ({ material, color: material.color.clone() }));
    beam.color.set(finish.reflection);
    const phase = { t: 0 };
    const timeline = gsap.timeline();
    if (changedForm) {
      model.scale.setScalar(.965);
      model.rotation.y = -.34;
      timeline.to(model.scale, { x: 1, y: 1, z: 1, duration: 1.15, ease: settleEase }, 0)
        .to(model.rotation, { y: 0, duration: 1.3, ease: settleEase }, 0)
        .to(light.current, { studio: 1, duration: 1.05, ease: "power2.out", onUpdate: () => applyStudio(light.current.studio) }, .08);
    }
    timeline.to(phase, { t: 1, duration: changedForm ? 1.1 : .82, ease: "power2.inOut", onUpdate: () => {
      const t = phase.t;
      if (!changedForm) for (const start of starts) start.material.color.lerpColors(start.color, color, t);
      beam.position.x = -3.8 + t * 7.6;
      beam.intensity = Math.sin(Math.PI * t) * (changedForm ? 1.05 : 1.35);
      invalidate();
    } }, changedForm ? .12 : 0);
    return () => { timeline.kill(); };
    // applyStudio only writes refs and the scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset, finish, reduced, invalidate]);

  // Facet Reveal: a new stone settles into its seat while a small accent light catches it.
  const { stones } = shown;
  useEffect(() => {
    if (!asset || !gemLight.current) return;
    const accent = gemLight.current;
    const shownStones = stones.map((stone) => {
      const result = showStudioGemstone(asset.gems, stone, stones.length > 1);
      const mesh = asset.gems.slots.get(stone.slotNumber)?.stone;
      if (result.status !== "unavailable" && mesh?.material instanceof MeshStandardMaterial) {
        mesh.material.roughness = .03;
        mesh.material.envMapIntensity = 2.3;
        if (mesh.material instanceof MeshPhysicalMaterial) { mesh.material.clearcoat = 1; mesh.material.clearcoatRoughness = .02; }
      }
      return { result, mesh };
    });
    if (shownStones.some(({ result }) => result.status === "unavailable")) onDetail("The gemstone preview is unavailable for this seat.");
    const tweens: gsap.core.Animation[] = [];
    if (!reduced && stones.length > 0) {
      const phase = { t: 0 };
      tweens.push(gsap.to(phase, { t: 1, duration: .95, ease: "sine.inOut", onUpdate: () => {
        accent.intensity = .3 + 1.5 * Math.sin(phase.t * Math.PI);
        accent.position.x = .8 - 1.6 * phase.t;
        invalidate();
      } }));
      for (const { mesh } of shownStones) {
        if (!mesh || !(mesh.material instanceof MeshStandardMaterial)) continue;
        const material = mesh.material;
        mesh.scale.setScalar(.84);
        material.envMapIntensity = .5;
        tweens.push(gsap.to(mesh.scale, { x: 1, y: 1, z: 1, duration: .7, ease: settleEase }),
          gsap.to(material, { envMapIntensity: 2.3, duration: .9, ease: "power2.out", onUpdate: invalidate }));
      }
    }
    invalidate();
    return () => {
      tweens.forEach((tween) => tween.kill());
      accent.intensity = .3;
      shownStones.forEach(({ result, mesh }) => { mesh?.scale.setScalar(1); result.clear?.(); });
      invalidate();
    };
  }, [asset, stones, reduced, invalidate, onDetail]);

  // Engraving: the face turns toward the viewer and the sample artwork is drawn across it.
  const packageChoice = shown.package;
  useEffect(() => {
    if (!asset || !heroView.current) return;
    const view = heroView.current;
    if (packageChoice === "NONE") {
      if (reduced) { view.rotation.x = 0; invalidate(); return; }
      const settle = gsap.to(view.rotation, { x: 0, duration: .7, ease: settleEase, onUpdate: invalidate });
      return () => { settle.kill(); };
    }
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(9000)]);
    const kind = packageChoice === "FINGERPRINT" ? "fingerprint" : "soundwave";
    const sample = kind === "fingerprint" ? "NATURAL" : "CLASSIC";
    const surface = inspectStudioEngraving(asset.scene, asset.form.templateCode, kind, asset.form.ring.engravingAnchor ?? undefined).surface;
    if (!surface) { onDetail("The sample artwork is unavailable for this surface."); return; }
    let clear: (() => void) | undefined;
    const tweens: gsap.core.Animation[] = [];
    if (!reduced) tweens.push(gsap.to(view.rotation, { x: .23, duration: .85, ease: settleEase, onUpdate: invalidate }));
    else view.rotation.x = .23;
    void fetch(`/api/engraving-examples/${kind}?sample=${sample}`, { signal }).then(async (response) => {
      if (!response.ok) throw new Error("Sample unavailable");
      const { sampleSvg } = studioSampleResponse.parse(await response.json());
      const artwork = await makeStudioEngraving(sampleSvg, surface, signal);
      if (artwork.reason !== undefined) throw new Error(artwork.reason);
      if (signal.aborted) { artwork.dispose(); return; }
      const base = surface.mesh.material;
      const relief = bindStudioRelief(surface.mesh);
      if (!relief || Array.isArray(base)) { artwork.dispose(); throw new Error("Sample material unavailable"); }
      artworkSurface.current = { mesh: surface.mesh, base };
      relief.apply(artwork.texture, artwork.depthUv);
      const edge = { value: surface.bounds[0] - .03 };
      const finalEdge = surface.bounds[2] + .04;
      const contrast = kind === "fingerprint" ? .35 : .43;
      if (reduced) relief.reveal(finalEdge, contrast);
      else {
        relief.reveal(edge.value, contrast);
        tweens.push(gsap.to(edge, { value: finalEdge, duration: kind === "fingerprint" ? 1.05 : .9, ease: "power2.inOut", onUpdate: () => {
          relief.reveal(edge.value, contrast);
          invalidate();
        } }));
      }
      clear = () => { artworkSurface.current = undefined; relief.dispose(); artwork.dispose(); };
      invalidate();
    }).catch(() => { if (!controller.signal.aborted) onDetail("The sample artwork is temporarily unavailable."); });
    return () => {
      controller.abort();
      tweens.forEach((tween) => tween.kill());
      clear?.();
      invalidate();
    };
  }, [asset, packageChoice, reduced, onDetail, invalidate]);

  return <>
    {/* A jewellery studio: one large warm softbox, an overhead strip, a cool rim and a broad
        back light, with the dark room itself as negative fill so polished metal keeps its depth. */}
    <Environment resolution={256} frames={1}>
      <color attach="background" args={["#5d6168"]} />
      <Lightformer form="rect" intensity={2.4} position={[-3, 2.2, 3.4]} target={[0, 0, 0]} scale={[7, 5, 1]} color="#fff3e4" />
      <Lightformer form="rect" intensity={3} position={[0, 5.2, .4]} target={[0, 0, 0]} scale={[8, 1.1, 1]} color="#ffffff" />
      <Lightformer form="rect" intensity={2.2} position={[4, 1.1, -2.4]} target={[0, 0, 0]} scale={[1.2, 5.6, 1]} color="#dce8fb" />
      <Lightformer form="rect" intensity={1.25} position={[0, 1.2, -5]} target={[0, 0, 0]} scale={[10, 3.6, 1]} color="#f1f2f4" />
      <Lightformer form="rect" intensity={1.5} position={[0, -4, .6]} target={[0, 0, 0]} scale={[9, 4, 1]} color="#efe6da" />
      <Lightformer form="rect" intensity={1.1} position={[3.4, -.6, 3.2]} target={[0, 0, 0]} scale={[3.2, 3.4, 1]} color="#fbf4ea" />
      <Lightformer form="rect" intensity={.9} position={[-4.6, -.3, -1.4]} target={[0, 0, 0]} scale={[2, 4.8, 1]} color="#f4ebe0" />
      {/* Negative fill: two dark flags keep a defined edge on the polished faces. */}
      <Lightformer form="rect" intensity={1} position={[-4.2, 1.6, 1.2]} target={[0, 0, 0]} scale={[1.1, 3.6, 1]} color="#14181d" />
      <Lightformer form="rect" intensity={1} position={[2.6, 3.4, 3.6]} target={[0, 0, 0]} scale={[2.6, .45, 1]} color="#14181d" />
    </Environment>
    <directionalLight ref={key} color="#fff1df" intensity={1.25} position={[-3.2, 4.4, 4]} />
    <directionalLight color="#d9e6ff" intensity={.9} position={[3.6, 1.6, -3.4]} />
    <directionalLight ref={sweep} intensity={0} position={[-3.8, 1.8, 3.4]} />
    <directionalLight ref={gemLight} color="#f3f8ff" intensity={.3} position={[.8, 3.4, 4.2]} />
    <group ref={userView} position={[0, -.08, 0]}>
      <group ref={heroView}>
        <group rotation={[.71, -.37, -.24]}>
          <group ref={product}>{asset && <primitive object={asset.scene} dispose={null} />}</group>
        </group>
      </group>
    </group>
    {/* Daylight casts a soft grey ground shadow; the night studio a deeper one under the top light. */}
    <ContactShadows position={[0, -1.62, 0]} scale={7.5} far={3.4} blur={3.1} resolution={512}
      opacity={theme === "dark" ? .62 : .26} color={theme === "dark" ? "#000000" : "#2a3542"} />
  </>;
}

export default function AtelierSculpture(props: SculptureProps) {
  return <Canvas frameloop="demand" dpr={[1, 1.6]} camera={{ position: [0, .12, 6.3], fov: 33, near: .1, far: 24 }}
    gl={{ alpha: true, antialias: true }} fallback={null}
    onCreated={({ gl }) => { gl.toneMapping = NeutralToneMapping; gl.toneMappingExposure = 1.04; }}>
    <Ring {...props} />
  </Canvas>;
}
