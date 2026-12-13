"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Box3, Color, DirectionalLight, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Texture, Vector3, type Material, type Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { normalizeRingObject } from "@/components/3d/prepare-ring-model";
import { gsap } from "@/lib/gsap-setup";
import type { AtelierFinish } from "./atelier-materials";

type SculptureProps = {
  url: string;
  finish: AtelierFinish;
  angle: number;
  onReady: () => void;
  onError: () => void;
};

function prepare(scene: Object3D) {
  const painted = new Map<MeshStandardMaterial, number>();
  const geometries = new Set<Mesh["geometry"]>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    geometries.add(object.geometry);
    for (const material of [object.material].flat()) {
      materials.add(material);
      Object.values(material).forEach((value) => { if (value instanceof Texture) textures.add(value); });
      if (material instanceof MeshStandardMaterial && /^MAT_SILVER_/.test(material.name)) {
        // Keep the softer finish of the face and the sharper reflection of the body.
        painted.set(material, material.roughness >= .2 ? .085 : -.08);
      }
    }
  });
  normalizeRingObject(scene, 2.75);
  const dispose = () => {
    geometries.forEach((item) => item.dispose());
    materials.forEach((item) => item.dispose());
    textures.forEach((item) => item.dispose());
  };
  return { scene, painted, dispose };
}

function fitCamera(camera: PerspectiveCamera, model: Group, aspect: number) {
  const height = new Box3().setFromObject(model).getSize(new Vector3()).y;
  camera.zoom = Math.min(1.6, aspect * 1.27, 4.4 / Math.max(height, 1));
  camera.updateProjectionMatrix();
}

function applyFinish(painted: Map<MeshStandardMaterial, number>, color: Color, roughness: number) {
  for (const [material, offset] of painted) {
    material.metalness = .98;
    material.envMapIntensity = 1.24;
    material.color.copy(color);
    material.roughness = roughness + offset;
  }
}

function Ring({ url, finish, angle, onReady, onError }: SculptureProps) {
  const { invalidate, size, gl, camera } = useThree();
  const ring = useRef<Group>(null);
  const swivel = useRef<Group>(null);
  const sweep = useRef<DirectionalLight>(null);
  const [asset, setAsset] = useState<ReturnType<typeof prepare>>();
  const lastAsset = useRef<typeof asset>(undefined);
  const liveFinish = useRef(finish);
  useLayoutEffect(() => { liveFinish.current = finish; }, [finish]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let parsed: ReturnType<typeof prepare> | undefined;
    void fetch(url, { signal, redirect: "error" }).then(async (response) => {
      if (!response.ok) throw new Error("Atelier model unavailable");
      const bytes = await response.arrayBuffer();
      signal.throwIfAborted();
      const length = new DataView(bytes).getUint32(12, true);
      const manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)));
      if (manifest.buffers?.some(({ uri }: { uri?: string }) => uri) || manifest.images?.some(({ uri }: { uri?: string }) => uri)) {
        throw new Error("Atelier model must be self-contained");
      }
      const { scene } = await new GLTFLoader().parseAsync(bytes, "");
      parsed = prepare(scene);
      if (signal.aborted) { parsed.dispose(); parsed = undefined; return; }
      if (!parsed.painted.size) throw new Error("Atelier model has no mapped metal surfaces");
      setAsset(parsed);
    }).catch(() => { if (!signal.aborted) onError(); });
    gl.domElement.addEventListener("webglcontextlost", onError);
    return () => {
      controller.abort();
      gl.domElement.removeEventListener("webglcontextlost", onError);
      parsed?.dispose();
    };
  }, [url, gl, onError]);

  useLayoutEffect(() => {
    if (!asset || !swivel.current || !(camera instanceof PerspectiveCamera)) return;
    fitCamera(camera, swivel.current, size.width / Math.max(1, size.height));
    invalidate();
  }, [asset, camera, size.width, size.height, invalidate]);

  useEffect(() => {
    if (!asset) return;
    const frame = requestAnimationFrame(onReady);
    return () => cancelAnimationFrame(frame);
  }, [asset, onReady]);

  useLayoutEffect(() => {
    if (!asset || !sweep.current || !swivel.current) return;
    const light = sweep.current, shell = swivel.current;
    const current = liveFinish.current;
    const color = new Color(current.color);
    const targetLight = new Color(current.reflection);
    if (lastAsset.current !== asset) {
      applyFinish(asset.painted, color, current.roughness);
      lastAsset.current = asset;
      light.color.copy(targetLight);
      invalidate();
      return;
    }
    const originals = Array.from(asset.painted, ([material, offset]) => ({
      material, offset, color: material.color.clone(), roughness: material.roughness,
    }));
    const startingLight = light.color.clone();
    const startingIntensity = light.intensity;
    const startingLightX = startingIntensity > .01 ? light.position.x : -4;
    const startingRotation = shell.rotation.y;
    const phase = { value: 0 };
    const tween = gsap.to(phase, { value: 1, duration: .66, ease: "power2.inOut", onUpdate: () => {
      const p = phase.value;
      for (const original of originals) {
        original.material.color.lerpColors(original.color, color, p);
        original.material.roughness = original.roughness + (current.roughness + original.offset - original.roughness) * p;
      }
      const arc = Math.sin(Math.PI * p);
      light.position.x = startingLightX + (4 - startingLightX) * p;
      light.color.lerpColors(startingLight, targetLight, p);
      light.intensity = (1 - p) * startingIntensity + arc * (3.2 - startingIntensity / 2);
      shell.rotation.y = (1 - p) * startingRotation + arc * (.145 - startingRotation / 2);
      invalidate();
    } });
    return () => { tween.kill(); };
  }, [asset, finish, invalidate]);

  useLayoutEffect(() => {
    if (!ring.current) return;
    const tween = gsap.to(ring.current.rotation, { y: angle, duration: .42, ease: "power3.out", onUpdate: invalidate });
    return () => { tween.kill(); };
  }, [angle, invalidate]);

  return <>
    <Environment resolution={128}>
      <color attach="background" args={["#5e6e83"]} />
      <Lightformer intensity={3.25} position={[-1.9, 3.1, 3.5]} target={[0, 0, 0]} scale={[5.7, 4, 1]} color="#fff3e4" />
      <Lightformer intensity={1.48} position={[-3.1, -.15, 2.2]} target={[0, 0, 0]} scale={[2.9, 4.5, 1]} color="#ffecd3" />
      <Lightformer intensity={2.7} position={[3.3, 1.2, 1.4]} target={[0, 0, 0]} scale={[1.1, 4.1, 1]} color="#d8eaff" />
      <Lightformer intensity={2.1} position={[1.7, 2.3, -3]} target={[0, 0, 0]} scale={[3.7, 1.4, 1]} />
      <Lightformer intensity={.83} position={[0, -3, 0]} target={[0, 0, 0]} scale={[4, 3, 1]} color="#b6cbdc" />
    </Environment>
    <directionalLight ref={sweep} intensity={0} position={[-4, 1.55, 3.3]} />
    <group ref={ring} position={[-.05, -.15, 0]}>
      <group ref={swivel}>
        <group rotation={[.74, -.36, -.26]}>
          {asset && <primitive object={asset.scene} dispose={null} />}
        </group>
      </group>
    </group>
  </>;
}

export default function AtelierSculpture(props: SculptureProps) {
  return <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ position: [0, .18, 6.2], fov: 34, near: .1, far: 30 }}
    gl={{ alpha: true, antialias: true }} fallback={null}>
    <Ring {...props} />
  </Canvas>;
}
