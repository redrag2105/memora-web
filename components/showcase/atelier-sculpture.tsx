"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import {
  Color, DirectionalLight, Euler, Group, Matrix3, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, PerspectiveCamera, SRGBColorSpace, Texture, Vector3, type Material,
} from "three";
import { exampleRelief } from "./assembly/example-relief";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { normalizeRingObject } from "@/components/3d/prepare-ring-model";
import { bindStudioGemstoneSlots, isGemstoneSetting, showStudioGemstone } from "@/components/3d/studio-gemstone-model";
import { inspectStudioEngraving, makeStudioEngraving } from "@/components/3d/studio-engraving";
import { bindStudioRelief } from "@/components/3d/studio-engraving-relief";
import { studioSampleResponse } from "@/lib/catalog/studio-engraving";
import { gsap } from "@/lib/gsap-setup";
import { blend, useAtelierEnvironment } from "./atelier-lighting";
import type { AtelierFinish, AtelierForm, AtelierSelection } from "./atelier-materials";

export type AtelierOrbit = { yaw: number; pitch: number; dragging: boolean; invalidate?: () => void };
export type AtelierFocus = { kind: "stone" | "engraving"; formId: string; slotNumber?: number };

type SculptureProps = {
  selection: AtelierSelection;
  requested?: AtelierSelection;
  orbit: RefObject<AtelierOrbit>;
  autoRotate: boolean;
  reduced: boolean;
  theme: "light" | "dark";
  focus?: AtelierFocus;
  onAim: (yaw: number, pitch: number, duration: number) => void;
  onReady: (formId: string, incoming?: AtelierSelection) => void;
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
  // Match the facet material before compilation, including hidden stone options.
  // Opaque seats use the reflected studio rig instead of a second transmission pass.
  for (const { stone } of gems.slots.values()) {
    if (stone.material instanceof MeshPhysicalMaterial) {
      stone.material.transmission = 0;
      stone.material.clearcoat = 1;
      stone.material.clearcoatRoughness = .02;
    }
  }
  return { scene, metal, gems, dispose, form };
}

type Model = Awaited<ReturnType<typeof loadModel>>;
type Presentation = { asset: Model; incoming?: AtelierSelection };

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
  camera.zoom = Math.min(1.30, width / Math.max(height, 1) * 1.08);
  camera.updateProjectionMatrix();
}

const settleEase = "power3.out";

const studioColor = {
  key: [new Color("#fffaf0"), new Color("#ffe7ca")],
  rim: [new Color("#f1f7ff"), new Color("#a6ccfa")],
  shadow: [new Color("#625c5a"), new Color("#090f1b")],
} as const;

function engravingNormal(surface: NonNullable<ReturnType<typeof inspectStudioEngraving>["surface"]>) {
  const { mesh, center } = surface;
  const uv = mesh.geometry.getAttribute("uv");
  const normals = mesh.geometry.getAttribute("normal");
  if (!normals) return;
  let nearest = 0, distance = Infinity;
  for (let index = 0; index < uv.count; index += 1) {
    const next = (uv.getX(index) - center[0]) ** 2 + (uv.getY(index) - center[1]) ** 2;
    if (next < distance) { nearest = index; distance = next; }
  }
  return new Vector3().fromBufferAttribute(normals, nearest).applyNormalMatrix(new Matrix3().getNormalMatrix(mesh.matrixWorld));
}

function aimOrbit(direction: Vector3, { yaw, pitch }: AtelierOrbit) {
  const aim = { yaw, pitch };
  const rotation = new Euler(0, 0, 0, "YXZ");
  const trial = new Vector3();
  let best = trial.copy(direction).applyEuler(rotation.set(pitch, yaw, 0)).z;
  for (let x = -.6; x <= .6; x += .04) {
    for (let delta = -1.35; delta <= 1.35; delta += .045) {
      const y = yaw + delta;
      const facing = trial.copy(direction).applyEuler(rotation.set(x, y, 0)).z;
      const score = facing - .09 * ((x - pitch) ** 2 + delta ** 2);
      if (score > best) { best = score; aim.yaw = y; aim.pitch = x; }
    }
  }
  return aim;
}

function Ring({ selection, requested, orbit, autoRotate, reduced, theme, focus, onAim, onReady, onModelError, onContextLoss, onDetail, onInvalidate }: SculptureProps) {
  const { invalidate, size, gl, camera, scene } = useThree();
  const userView = useRef<Group>(null);
  const product = useRef<Group>(null);
  const sweep = useRef<DirectionalLight>(null);
  const key = useRef<DirectionalLight>(null);
  const rim = useRef<DirectionalLight>(null);
  const rake = useRef<DirectionalLight>(null);
  const shadow = useRef<Group>(null);
  const gemLight = useRef<DirectionalLight>(null);
  const cache = useRef(new Map<string, { model: Promise<Model>; controller: AbortController }>());
  const [presentation, setPresentation] = useState<Presentation>();
  const committed = useRef<Presentation | undefined>(undefined);
  const painted = useRef<Presentation | undefined>(undefined);
  const angularSpeed = useRef(0);
  const asset = presentation?.asset;
  const target = requested?.form ?? selection.form;
  const shown = requested && presentation?.incoming === requested ? requested : selection;
  const artworkSurface = useRef<{ mesh: Mesh; base: MeshStandardMaterial } | undefined>(undefined);
  const light = useRef({ studio: 1, night: theme === "dark" ? 1 : 0 });
  const { environment, shade } = useAtelierEnvironment();

  useEffect(() => {
    const models = cache.current;
    return () => {
      models.forEach(({ model, controller }) => {
        controller.abort();
        void model.then(({ dispose }) => dispose(), () => undefined);
      });
      models.clear();
    };
  }, []);

  // Studio level: the environment, key and rim follow one value so a change of form can dim
  // the room, swap the piece in the low light and bring the light back across it.
  const applyStudio = (value: number) => {
    light.current.studio = value;
    const t = light.current.night;
    scene.environmentIntensity = blend(1.07, 1.10, t) * value;
    gl.toneMappingExposure = blend(1.02, 1.06, t);
    if (key.current) {
      key.current.color.lerpColors(...studioColor.key, t);
      key.current.position.set(blend(-3.8, -2.8, t), blend(3.8, 5.2, t), blend(4.1, 3.1, t));
      key.current.intensity = blend(1.1, 1.53, t) * value;
    }
    if (rim.current) {
      rim.current.color.lerpColors(...studioColor.rim, t);
      rim.current.position.set(4, blend(2.3, 1.8, t), blend(-2.8, -4.4, t));
      rim.current.intensity = blend(.66, 1.38, t) * value;
    }
    if (product.current) {
      const retreat = 1 - value;
      product.current.position.y = -.13 * retreat;
      product.current.scale.setScalar(1 - .036 * retreat);
    }
    const plane = shadow.current?.children[0];
    if (plane instanceof Mesh && plane.material instanceof MeshBasicMaterial) {
      plane.material.color.lerpColors(...studioColor.shadow, t);
      plane.material.opacity = blend(.22, .37, t) * blend(.45, 1, value);
    }
    invalidate();
  };

  useLayoutEffect(() => {
    const apply = () => { shade(light.current.night); applyStudio(light.current.studio); };
    const night = theme === "dark" ? 1 : 0;
    if (reduced || light.current.night === night) { light.current.night = night; apply(); return; }
    const transition = gsap.to(light.current, { night, duration: .6, ease: "power2.inOut", onUpdate: apply });
    return () => { transition.kill(); };
    // The shared stage lights and probe live in refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, reduced]);

  useEffect(() => {
    const alreadyShown = asset?.form.templateId === target.templateId && (!requested || presentation?.incoming === requested);
    if (alreadyShown && presentation?.incoming === selection && committed.current !== presentation) {
      committed.current = presentation;
      return;
    }
    // A superseded request restores the current piece while waiting for the next model.
    const restore = light.current.studio < 1 && gsap.to(light.current, {
      studio: 1, duration: reduced ? 0 : .42, ease: "power2.out", overwrite: "auto", onUpdate: () => applyStudio(light.current.studio),
    });
    if (alreadyShown) return () => { if (restore) restore.kill(); };
    const models = cache.current;
    let pending = models.get(target.templateId);
    if (!pending) {
      const controller = new AbortController();
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(16000)]);
      const entry = { controller, model: loadModel(target, signal).then(async model => {
        try {
          await gl.compileAsync(model.scene, camera, scene);
          return model;
        } catch (error) {
          model.dispose();
          throw error;
        }
      }) };
      pending = entry;
      models.set(target.templateId, entry);
      void entry.model.catch(() => { if (models.get(target.templateId) === entry) models.delete(target.templateId); });
    }
    let live = true;
    let dim: gsap.core.Tween | undefined;
    void pending.model.then((model) => {
      if (!live) return;
      const swap = () => { if (live) setPresentation({ asset: model, incoming: requested }); };
      if (!asset || reduced) { swap(); return; }
      dim = gsap.to(light.current, {
        studio: .24, duration: .29, ease: "power2.inOut", overwrite: "auto",
        onUpdate: () => applyStudio(light.current.studio), onComplete: swap,
      });
    }, () => { if (live) onModelError(target.templateId); });
    return () => { live = false; dim?.kill(); if (restore) restore.kill(); };
    // applyStudio only writes refs and the scene; the effect follows the requested form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, requested, onModelError, reduced]);

  useLayoutEffect(() => {
    if (!presentation) return;
    onReady(presentation.asset.form.templateId, presentation.incoming);
  }, [presentation, onReady]);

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

  useEffect(() => { invalidate(); }, [autoRotate, invalidate]);
  useFrame((_, delta) => {
    const view = orbit.current;
    if (autoRotate && !view.dragging) {
      const elapsed = Math.min(delta, .045);
      angularSpeed.current = blend(angularSpeed.current, .49, 1 - Math.exp(-4 * elapsed));
      view.yaw += angularSpeed.current * elapsed;
      invalidate();
    } else {
      angularSpeed.current = 0;
    }
    userView.current?.rotation.set(view.pitch, view.yaw, 0, "YXZ");
  });

  useEffect(() => {
    const view = userView.current;
    if (!focus || !asset || asset.form.templateId !== focus.formId || !view || reduced || orbit.current.dragging) return;
    view.rotation.set(orbit.current.pitch, orbit.current.yaw, 0, "YXZ");
    view.updateWorldMatrix(true, true);
    let direction: Vector3 | undefined;
    if (focus.kind === "stone" && focus.slotNumber !== undefined) {
      const slot = asset.gems.slots.get(focus.slotNumber);
      direction = slot?.anchor.getWorldPosition(new Vector3()).sub(view.getWorldPosition(new Vector3())).normalize();
    } else if (focus.kind === "engraving" && shown.package !== "NONE") {
      const kind = shown.package === "FINGERPRINT" ? "fingerprint" : "soundwave";
      const { surface } = inspectStudioEngraving(asset.scene, asset.form.templateCode, kind, asset.form.ring.engravingAnchor ?? undefined);
      if (surface) direction = engravingNormal(surface);
    }
    if (!direction?.lengthSq()) return;
    direction.transformDirection(view.matrixWorld.clone().invert());
    const aim = aimOrbit(direction, orbit.current);
    onAim(aim.yaw, aim.pitch, focus.kind === "stone" ? .62 : .78);
  }, [asset, focus, onAim, orbit, reduced, shown.package]);

  // Reveal and Material Sweep. A new form arrives in the dimmed studio and the light returns
  // with a soft sweep across it; a new metal blends its color under the same sweep.
  const { finish } = shown;
  useLayoutEffect(() => {
    if (!asset || !sweep.current) return;
    const beam = sweep.current;
    const color = alloy(finish);
    const arriving = painted.current !== presentation;
    painted.current = presentation;
    if (arriving || reduced) paintMetal(asset, finish);
    if (reduced) {
      beam.intensity = 0;
      applyStudio(1);
      return;
    }
    const starts = Array.from(asset.metal, ([material, offset]) => ({
      material, color: material.color.clone(), roughness: material.roughness, target: finish.roughness + offset,
    }));
    beam.color.set(finish.reflection);
    const phase = { t: 0 };
    const timeline = gsap.timeline();
    if (light.current.studio < 1) {
      timeline.to(light.current, { studio: 1, duration: .79, ease: settleEase, onUpdate: () => applyStudio(light.current.studio) }, 0);
    }
    timeline.to(phase, { t: 1, duration: arriving ? .88 : .73, ease: "power2.inOut", onUpdate: () => {
      const t = phase.t;
      if (!arriving) {
        for (const start of starts) {
          start.material.color.lerpColors(start.color, color, t);
          start.material.roughness = blend(start.roughness, start.target, t);
        }
      }
      const activeRelief = artworkSurface.current;
      if (activeRelief?.mesh.material instanceof MeshStandardMaterial) {
        activeRelief.mesh.material.color.copy(activeRelief.base.color);
        activeRelief.mesh.material.roughness = activeRelief.base.roughness;
      }
      beam.position.x = -3.8 + t * 7.6;
      beam.intensity = Math.sin(Math.PI * t) * (arriving ? 1.05 : .94);
      invalidate();
    } }, arriving ? .04 : 0);
    return () => { timeline.kill(); beam.intensity = 0; };
    // applyStudio only writes refs and the scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset, presentation, finish, reduced, invalidate]);

  // Facet Reveal: a new stone settles into its seat while a small accent light catches it.
  const { stones } = shown;
  useLayoutEffect(() => {
    if (!asset || !gemLight.current) return;
    const accent = gemLight.current;
    const shownStones = stones.map((stone) => {
      const result = showStudioGemstone(asset.gems, stone, stones.length > 1);
      const mesh = asset.gems.slots.get(stone.slotNumber)?.stone;
      if (result.status !== "unavailable" && mesh?.material instanceof MeshStandardMaterial) {
        mesh.material.roughness = .03;
        mesh.material.envMapIntensity = 2.3;
      }
      return { result, mesh };
    });
    if (shownStones.some(({ result }) => result.status === "unavailable")) onDetail("The gemstone preview is unavailable for this seat.");
    const tweens: gsap.core.Animation[] = [];
    if (!reduced && stones.length > 0) {
      const phase = { t: 0 };
      tweens.push(gsap.to(phase, { t: 1, duration: .68, ease: "sine.inOut", onUpdate: () => {
        accent.intensity = .3 + 1.05 * Math.sin(phase.t * Math.PI);
        accent.position.x = .8 - 1.6 * phase.t;
        invalidate();
      } }));
      for (const { mesh } of shownStones) {
        if (!mesh || !(mesh.material instanceof MeshStandardMaterial)) continue;
        const material = mesh.material;
        material.envMapIntensity = 1.5;
        tweens.push(gsap.to(material, { envMapIntensity: 2.3, duration: .63, ease: "power2.out", onUpdate: invalidate }));
      }
    }
    invalidate();
    return () => {
      tweens.forEach((tween) => tween.kill());
      accent.intensity = .3;
      shownStones.forEach(({ result }) => result.clear?.());
      invalidate();
    };
  }, [asset, stones, reduced, invalidate, onDetail]);

  // Engraving: the face turns toward the viewer and the sample artwork is drawn across it.
  const packageChoice = shown.package;
  useEffect(() => {
    if (!asset || packageChoice === "NONE") return;
    const beam = rake.current;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(9000)]);
    const kind = packageChoice === "FINGERPRINT" ? "fingerprint" : "soundwave";
    const sample = kind === "fingerprint" ? "NATURAL" : "CLASSIC";
    const surface = inspectStudioEngraving(asset.scene, asset.form.templateCode, kind, asset.form.ring.engravingAnchor ?? undefined).surface;
    if (!surface) { onDetail("The sample artwork is unavailable for this surface."); return; }
    let clear: (() => void) | undefined;
    const tweens: gsap.core.Animation[] = [];
    const artworkSource = asset.form.illustration ? Promise.resolve(asset.form.illustration)
      : fetch(`/api/engraving-examples/${kind}?sample=${sample}`, { signal }).then(async (response) => {
      if (!response.ok) throw new Error("Sample unavailable");
      return studioSampleResponse.parse(await response.json());
    });
    void artworkSource.then(async ({ sampleSvg }) => {
      if (signal.aborted) return;
      const artwork = asset.form.illustration
        ? await exampleRelief(kind, signal).catch(() => makeStudioEngraving(sampleSvg, surface, signal))
        : await makeStudioEngraving(sampleSvg, surface, signal);
      if (artwork.reason !== undefined) throw new Error(artwork.reason);
      if (signal.aborted) { artwork.dispose(); return; }
      const base = surface.mesh.material;
      const relief = bindStudioRelief(surface.mesh);
      if (!relief || !(base instanceof MeshStandardMaterial)) { artwork.dispose(); throw new Error("Sample material unavailable"); }
      // Keep the current finish on screen while the engraved material compiles.
      relief.apply(artwork.texture, artwork.depthUv);
      const compiling = gl.compileAsync(surface.mesh, camera, scene);
      surface.mesh.material = base;
      try {
        await compiling;
        signal.throwIfAborted();
      } catch (error) {
        relief.dispose();
        artwork.dispose();
        throw error;
      }
      artworkSurface.current = { mesh: surface.mesh, base };
      relief.apply(artwork.texture, artwork.depthUv);
      const edge = { value: surface.bounds[0] - .03, phase: 0 };
      const finalEdge = surface.bounds[2] + .04;
      const contrast = kind === "fingerprint" ? .35 : .43;
      if (reduced) relief.reveal(finalEdge, contrast);
      else {
        relief.reveal(edge.value, contrast);
        tweens.push(gsap.to(edge, { value: finalEdge, phase: 1, duration: .86, ease: "power2.inOut", onUpdate: () => {
          relief.reveal(edge.value, contrast);
          if (beam) beam.intensity = .83 * Math.sin(Math.PI * edge.phase);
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
      if (beam) beam.intensity = 0;
      invalidate();
    };
  }, [asset, packageChoice, reduced, onDetail, invalidate, gl, camera, scene]);

  return <>
    {environment}
    <directionalLight ref={key} color="#fff9f0" intensity={.94} position={[-3.2, 4.4, 4]} />
    <directionalLight ref={rim} color="#edf3ff" intensity={.46} position={[3.6, 1.6, -3.4]} />
    <directionalLight ref={sweep} intensity={0} position={[-3.8, 1.8, 3.4]} />
    <directionalLight ref={rake} color="#ffe7c5" intensity={0} position={[-4.1, 1.4, 2.2]} />
    <directionalLight ref={gemLight} color="#f3f8ff" intensity={.3} position={[.8, 3.4, 4.2]} />
    <group ref={userView} position={[0, size.width > 500 ? -.22 : -.08, 0]}>
      <group rotation={[.71, -.37, -.24]}>
        <group ref={product}>{asset && <primitive object={asset.scene} dispose={null} />}</group>
      </group>
    </group>
    <ContactShadows ref={shadow} position={[0, -1.35, 0]} scale={3.4} far={2.9} blur={4.5} resolution={256}
      opacity={.18} color="#171717" />
  </>;
}

export default function AtelierSculpture(props: SculptureProps) {
  return <Canvas frameloop="demand" dpr={[1, 1.6]} camera={{ position: [0, .12, 6.3], fov: 33, near: .1, far: 24 }}
    gl={{ alpha: true, antialias: true }} fallback={null}
    onCreated={({ gl }) => { gl.toneMapping = NeutralToneMapping; gl.toneMappingExposure = 1.04; }}>
    <Ring {...props} />
  </Canvas>;
}
