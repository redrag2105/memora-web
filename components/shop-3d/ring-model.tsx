"use client";

import { prepareRingModelScene } from "@/components/3d/prepare-ring-model";
import { useFrame, useLoader } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  BIOMETRIC_TEXTURE_URLS,
  classifySurfaceMesh,
  type LoadedBiometricMaps,
} from "./biometric-default-textures";
import {
  getFinishParams,
  getMetalColor,
  getTubeRadius,
  type EngravableBio,
  type RingStudioConfig,
} from "./ring-studio-config";

type RingModelProps = {
  config: RingStudioConfig;
  autoRotate?: boolean;
  /** Which biometric surface mesh is visible (defaults from config.engraving). */
  activeSurface?: EngravableBio;
};

function configureMap(
  texture: THREE.Texture,
  { srgb = false, flipY = false }: { srgb?: boolean; flipY?: boolean } = {},
) {
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.flipY = flipY;
  texture.needsUpdate = true;
  return texture;
}

function applyTextureTransform(
  texture: THREE.Texture | null,
  {
    offsetX = 0,
    offsetY = 0,
    repeatX = 1,
    repeatY = 1,
    rotationDeg = 0,
  }: {
    offsetX?: number;
    offsetY?: number;
    repeatX?: number;
    repeatY?: number;
    rotationDeg?: number;
  },
) {
  if (!texture) return;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.offset.set(offsetX, offsetY);
  texture.repeat.set(repeatX, repeatY);
  texture.center.set(0.5, 0.5);
  texture.rotation = THREE.MathUtils.degToRad(rotationDeg);
  texture.needsUpdate = true;
}

function getImageAspect(texture: THREE.Texture | null): number {
  if (!texture?.image) return 1;
  const img = texture.image as { width?: number; height?: number };
  if (!img.width || !img.height) return 1;
  return img.width / Math.max(1, img.height);
}

/**
 * True surface aspect from UV→world density:
 * (world units per U) / (world units per V).
 * BBox is unreliable on curved ring plates — this keeps texture unstretched.
 */
function getUvWorldAspect(mesh: THREE.Mesh): number {
  const geo = mesh.geometry;
  if (!(geo instanceof THREE.BufferGeometry)) return 1;
  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");
  if (!pos || !uv) return 1;

  let uWorld = 0;
  let uSpan = 0;
  let vWorld = 0;
  let vSpan = 0;

  const accumulate = (i0: number, i1: number) => {
    const dx = pos.getX(i1) - pos.getX(i0);
    const dy = pos.getY(i1) - pos.getY(i0);
    const dz = pos.getZ(i1) - pos.getZ(i0);
    const worldLen = Math.hypot(dx, dy, dz);
    if (worldLen < 1e-10) return;
    const du = Math.abs(uv.getX(i1) - uv.getX(i0));
    const dv = Math.abs(uv.getY(i1) - uv.getY(i0));
    if (du >= dv && du > 1e-8) {
      uWorld += worldLen;
      uSpan += du;
    } else if (dv > 1e-8) {
      vWorld += worldLen;
      vSpan += dv;
    }
  };

  const index = geo.getIndex();
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      const b = index.getX(i + 1);
      const c = index.getX(i + 2);
      accumulate(a, b);
      accumulate(b, c);
      accumulate(c, a);
    }
  } else {
    for (let i = 0; i + 2 < pos.count; i += 3) {
      accumulate(i, i + 1);
      accumulate(i + 1, i + 2);
      accumulate(i + 2, i);
    }
  }

  const uPer = uSpan > 1e-8 ? uWorld / uSpan : 1;
  const vPer = vSpan > 1e-8 ? vWorld / vSpan : 1;
  return uPer / Math.max(1e-6, vPer);
}

/**
 * Uniform UV scale with native image aspect (no stretch).
 * `fit` = 1 fills the reference frame (contain); `fit` > 1 zooms past the frame.
 */
function containRepeatInFrame(
  fit: number,
  meshUOverV: number,
  imageAspect: number,
  rotationDeg: number,
): { repeatX: number; repeatY: number } {
  const fitClamped = Math.min(5, Math.max(0.2, fit));
  const base = 1 / fitClamped;

  let meshAspect = meshUOverV;
  if (!(meshAspect > 0.25 && Number.isFinite(meshAspect))) {
    meshAspect = 2.6;
  }
  // Curved-plate UV density often collapses to ~1; plate between gems is wide.
  if (meshAspect > 0.85 && meshAspect < 1.15) {
    meshAspect = 2.6;
  }

  const img = Math.max(1e-6, imageAspect);
  const rot = ((rotationDeg % 180) + 180) % 180;
  const swapped = rot > 45 && rot < 135;
  // After texture.rotation, image width aligns with mesh V when swapped.
  const imgAlongU = swapped ? 1 / img : img;

  if (meshAspect >= imgAlongU) {
    // Mesh wider than image → letterbox on U (compress U / enlarge repeatX).
    const repeatAlongV = base;
    const repeatAlongU = base * (meshAspect / imgAlongU);
    return swapped
      ? { repeatX: repeatAlongV, repeatY: repeatAlongU }
      : { repeatX: repeatAlongU, repeatY: repeatAlongV };
  }

  // Mesh taller than image → letterbox on V.
  const repeatAlongU = base;
  const repeatAlongV = base * (imgAlongU / meshAspect);
  return swapped
    ? { repeatX: repeatAlongV, repeatY: repeatAlongU }
    : { repeatX: repeatAlongU, repeatY: repeatAlongV };
}

function ensureUv2(mesh: THREE.Mesh) {
  const geo = mesh.geometry;
  if (!(geo instanceof THREE.BufferGeometry)) return;
  if (geo.attributes.uv && !geo.attributes.uv2) {
    geo.setAttribute("uv2", geo.attributes.uv.clone());
  }
}

/**
 * `*_surface` meshes are UV bounds only — keep the plate invisible and
 * show just the engraved strokes (alpha cutout + relief).
 */
const ENGRAVE_LOOK = {
  bumpScale: 0.038,
  normalStrength: 0.55,
  /** Soft charcoal tint on the strokes (not a solid plate). */
  colorLift: 0.88,
  charcoalMix: 0.18,
  envMapIntensity: 1.15,
  roughnessBoost: 0.08,
  metalnessFloor: 0.78,
  /** Discard near-clear texels so the bounding quad disappears. */
  alphaTest: 0.22,
  opacity: 0.96,
};

function engravingStrokeColor(hex: string) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(ENGRAVE_LOOK.colorLift);
  c.lerp(new THREE.Color("#1c1814"), ENGRAVE_LOOK.charcoalMix);
  return c;
}

function buildSurfaceMaterial(
  maps: LoadedBiometricMaps,
  metalColor: string,
  roughness: number,
  metalness: number,
) {
  const hasAlpha = Boolean(maps.alpha);
  return new THREE.MeshStandardMaterial({
    color: engravingStrokeColor(metalColor),
    metalness: Math.min(1, Math.max(metalness, ENGRAVE_LOOK.metalnessFloor)),
    roughness: Math.min(1, roughness + ENGRAVE_LOOK.roughnessBoost),
    // Alpha defines visible strokes; empty UV bound stays invisible.
    alphaMap: maps.alpha ?? undefined,
    transparent: hasAlpha,
    opacity: ENGRAVE_LOOK.opacity,
    depthWrite: false,
    alphaTest: hasAlpha ? ENGRAVE_LOOK.alphaTest : 0,
    bumpMap: maps.heightmap ?? undefined,
    bumpScale: ENGRAVE_LOOK.bumpScale,
    normalMap: maps.normal ?? undefined,
    normalScale: new THREE.Vector2(
      ENGRAVE_LOOK.normalStrength,
      ENGRAVE_LOOK.normalStrength,
    ),
    // Skip roughnessMap — gray fill reads as noisy grain on the plate.
    // Skip aoMap — it shaded the whole reference quad as a dark rectangle.
    side: THREE.DoubleSide,
    envMapIntensity: ENGRAVE_LOOK.envMapIntensity,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

function ProceduralRingModel({
  config,
  autoRotate = true,
}: RingModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const metalColor = config.metalColor ?? getMetalColor(config.metal);
  const finishDefaults = getFinishParams(config.finish);
  const roughness = config.finishRoughness ?? finishDefaults.roughness;
  const metalness = config.finishMetalness ?? finishDefaults.metalness;
  const tubeRadius = getTubeRadius(config.width);
  const stoneColor =
    config.stoneColor ??
    (config.stone === "sapphire" ? "#4a6fa5" : "#f4f7ff");

  useFrame((_, delta) => {
    if (!groupRef.current || !autoRotate) return;
    groupRef.current.rotation.y += delta * 0.42;
  });

  return (
    <group ref={groupRef} rotation={[Math.PI / 2, 0, 0]}>
      <mesh castShadow receiveShadow>
        <torusGeometry args={[1, tubeRadius, 48, 160]} />
        <meshStandardMaterial
          color={metalColor}
          roughness={roughness}
          metalness={metalness}
          envMapIntensity={1.35}
        />
      </mesh>

      {config.stone !== "none" ? (
        <group position={[0, 1 + tubeRadius * 0.35, 0]}>
          <mesh castShadow>
            <octahedronGeometry args={[tubeRadius * 1.35, 1]} />
            <meshPhysicalMaterial
              color={stoneColor}
              roughness={config.stoneRoughness ?? 0.04}
              metalness={config.stoneMetalness ?? 0}
              transmission={config.stoneTransmission ?? 0.92}
              ior={config.stoneIor ?? 2.2}
              thickness={0.8}
              envMapIntensity={2}
            />
          </mesh>
          <mesh position={[0, -tubeRadius * 0.5, 0]}>
            <cylinderGeometry
              args={[
                tubeRadius * 0.35,
                tubeRadius * 0.55,
                tubeRadius * 0.6,
                16,
              ]}
            />
            <meshStandardMaterial
              color={metalColor}
              roughness={roughness}
              metalness={metalness}
            />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

function LoadedRingModel({
  config,
  autoRotate = true,
  activeSurface = "fingerprint",
}: RingModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const orbitAngleRef = useRef(0);
  const ringRadius = 1;
  const tubeRadius = getTubeRadius(config.width);
  const metalColor = config.metalColor ?? getMetalColor(config.metal);
  const finishDefaults = getFinishParams(config.finish);
  const roughness = config.finishRoughness ?? finishDefaults.roughness;
  const metalness = config.finishMetalness ?? finishDefaults.metalness;
  const modelUrl = config.modelUrl?.trim() as string;
  const gltf = useLoader(GLTFLoader, modelUrl);

  const loadedMaps = useLoader(THREE.TextureLoader, [
    ...BIOMETRIC_TEXTURE_URLS,
  ]);

  const { fingerprintMaps, soundwaveMaps } = useMemo(() => {
    const [
      fpHeight,
      fpNormal,
      fpRough,
      fpAo,
      fpOverlay,
      fpAlpha,
      swHeight,
      swNormal,
      swRough,
      swAo,
      swOverlay,
      swAlpha,
    ] = loadedMaps;

    const fingerprintMaps: LoadedBiometricMaps = {
      heightmap: configureMap(fpHeight.clone()),
      normal: configureMap(fpNormal.clone()),
      roughness: configureMap(fpRough.clone()),
      ao: configureMap(fpAo.clone()),
      overlay: configureMap(fpOverlay.clone(), { srgb: true }),
      alpha: configureMap(fpAlpha.clone()),
    };
    const soundwaveMaps: LoadedBiometricMaps = {
      heightmap: configureMap(swHeight.clone()),
      normal: configureMap(swNormal.clone()),
      roughness: configureMap(swRough.clone()),
      ao: configureMap(swAo.clone()),
      overlay: configureMap(swOverlay.clone(), { srgb: true }),
      alpha: configureMap(swAlpha.clone()),
    };
    return { fingerprintMaps, soundwaveMaps };
  }, [loadedMaps]);

  const transform = config.engravingTransform ?? {
    orbit: 0,
    scale: 1,
    rotate: 0,
  };
  // fit=1 fills the UV frame (contain). Fingerprint is boosted ×3, aspect kept.
  const engravingFit = Math.max(0.25, transform.scale || 1);
  const FINGERPRINT_SCALE_BOOST = 3.5;
  const FINGERPRINT_FIT = engravingFit * FINGERPRINT_SCALE_BOOST;
  // Fingerprint asset is upright; plate UV between gems needs 90° for layout.
  const FINGERPRINT_ROTATION_DEG = 85;
  const fingerprintRotation = transform.rotate + FINGERPRINT_ROTATION_DEG;
  const fingerprintOffsetX = transform.orbit * 0.03;
  const fingerprintOffsetY = 0.02;
  const soundwaveOffsetX = transform.orbit * 0.08;
  const soundwaveOffsetY = 0;

  const externalModel = useMemo(() => {
    const prepared = prepareRingModelScene(gltf.scene, { bandScale: 2 });

    let fingerprintMeshAspect = 1;
    let soundwaveMeshAspect = 1;
    prepared.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const kind = classifySurfaceMesh(node.name);
      if (kind === "fingerprint") {
        fingerprintMeshAspect = getUvWorldAspect(node);
      } else if (kind === "soundwave") {
        soundwaveMeshAspect = getUvWorldAspect(node);
      }
    });

    const fpImageAspect = getImageAspect(
      fingerprintMaps.alpha ??
        fingerprintMaps.overlay ??
        fingerprintMaps.heightmap,
    );
    const swImageAspect = getImageAspect(
      soundwaveMaps.alpha ?? soundwaveMaps.overlay ?? soundwaveMaps.heightmap,
    );

    const fpRepeat = containRepeatInFrame(
      FINGERPRINT_FIT,
      fingerprintMeshAspect,
      fpImageAspect,
      fingerprintRotation,
    );
    const swRepeat = containRepeatInFrame(
      engravingFit,
      soundwaveMeshAspect,
      swImageAspect,
      transform.rotate,
    );

    for (const tex of Object.values(fingerprintMaps)) {
      applyTextureTransform(tex, {
        offsetX: fingerprintOffsetX,
        offsetY: fingerprintOffsetY,
        ...fpRepeat,
        rotationDeg: fingerprintRotation,
      });
    }
    for (const tex of Object.values(soundwaveMaps)) {
      applyTextureTransform(tex, {
        offsetX: soundwaveOffsetX,
        offsetY: soundwaveOffsetY,
        ...swRepeat,
        rotationDeg: transform.rotate,
      });
    }

    prepared.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const surfaceKind = classifySurfaceMesh(node.name);

      if (surfaceKind) {
        ensureUv2(node);
        const maps =
          surfaceKind === "soundwave" ? soundwaveMaps : fingerprintMaps;
        node.material = buildSurfaceMaterial(
          maps,
          metalColor,
          roughness,
          metalness,
        );
        // Bounds-only decal: don't cast a rectangular shadow plate.
        node.castShadow = false;
        node.receiveShadow = false;
        node.renderOrder = 2;
        return;
      }

      const name = node.name.toLowerCase();
      const isGemMesh = name.includes("gem");
      const materials = Array.isArray(node.material)
        ? node.material
        : [node.material];
      for (const material of materials) {
        if (
          material instanceof THREE.MeshStandardMaterial ||
          material instanceof THREE.MeshPhysicalMaterial
        ) {
          if (isGemMesh && config.stone !== "none") {
            material.color.set(config.stoneColor ?? "#f4f7ff");
            material.roughness = config.stoneRoughness ?? 0.04;
            material.metalness = config.stoneMetalness ?? 0;
            if (material instanceof THREE.MeshPhysicalMaterial) {
              material.transmission = Math.min(
                1,
                Math.max(0, config.stoneTransmission ?? 0.92),
              );
              material.ior = Math.max(1, config.stoneIor ?? 2.2);
              material.thickness = 0.8;
            }
            material.envMapIntensity = Math.max(
              material.envMapIntensity ?? 1,
              1.55,
            );
            node.visible = true;
          } else if (isGemMesh && config.stone === "none") {
            node.visible = false;
          } else {
            material.color.set(metalColor);
            material.roughness = roughness;
            material.metalness = metalness;
            material.envMapIntensity = Math.max(
              material.envMapIntensity ?? 1,
              1.35,
            );
          }
          material.needsUpdate = true;
        }
      }
    });
    return prepared;
  }, [
    gltf.scene,
    metalColor,
    roughness,
    metalness,
    config.stone,
    config.stoneColor,
    config.stoneRoughness,
    config.stoneMetalness,
    config.stoneTransmission,
    config.stoneIor,
    fingerprintMaps,
    soundwaveMaps,
    engravingFit,
    FINGERPRINT_FIT,
    fingerprintRotation,
    fingerprintOffsetX,
    fingerprintOffsetY,
    soundwaveOffsetX,
    soundwaveOffsetY,
    transform.rotate,
  ]);

  useLayoutEffect(() => {
    externalModel.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const surfaceKind = classifySurfaceMesh(node.name);
      if (!surfaceKind) return;
      node.visible = surfaceKind === activeSurface;
    });
  }, [externalModel, activeSurface]);

  const stoneColor = useMemo(() => {
    if (config.stoneColor) return config.stoneColor;
    if (config.stone === "diamond") return "#f4f7ff";
    if (config.stone === "sapphire") return "#4a6fa5";
    return "#ffffff";
  }, [config.stone, config.stoneColor]);

  const hasEmbeddedGem = useMemo(() => {
    let found = false;
    gltf.scene.traverse((node) => {
      if (
        node instanceof THREE.Mesh &&
        node.name.toLowerCase().includes("gem")
      ) {
        found = true;
      }
    });
    return found;
  }, [gltf.scene]);

  useEffect(() => {
    orbitAngleRef.current = 0;
    if (groupRef.current) {
      groupRef.current.rotation.y = 0;
    }
  }, [modelUrl]);

  useFrame((_, delta) => {
    if (!groupRef.current || !autoRotate) return;
    orbitAngleRef.current =
      (orbitAngleRef.current + delta * 0.42) % (Math.PI * 2);
    groupRef.current.rotation.y = orbitAngleRef.current;
  });

  const stoneRoughness =
    config.stoneRoughness ?? (config.stone === "diamond" ? 0.04 : 0.14);
  const stoneMetalness = config.stoneMetalness ?? 0;
  const stoneTransmission =
    config.stoneTransmission ?? (config.stone === "none" ? 0 : 0.92);
  const stoneIor = config.stoneIor ?? 2.2;

  return (
    <group ref={groupRef} rotation={[Math.PI / 2, 0, 0]}>
      <primitive object={externalModel} />

      {config.stone !== "none" && !hasEmbeddedGem && (
        <group position={[0, ringRadius + tubeRadius * 0.35, 0]}>
          <mesh castShadow>
            <octahedronGeometry args={[tubeRadius * 1.35, 0]} />
            <meshPhysicalMaterial
              color={stoneColor}
              roughness={stoneRoughness}
              metalness={stoneMetalness}
              envMapIntensity={2}
              emissive={config.stone === "diamond" ? "#aaccff" : "#1a3050"}
              emissiveIntensity={config.stone === "diamond" ? 0.15 : 0.08}
              transmission={stoneTransmission}
              ior={stoneIor}
              thickness={0.8}
            />
          </mesh>
          <mesh position={[0, -tubeRadius * 0.5, 0]}>
            <cylinderGeometry
              args={[
                tubeRadius * 0.35,
                tubeRadius * 0.55,
                tubeRadius * 0.6,
                16,
              ]}
            />
            <meshStandardMaterial
              color={metalColor}
              roughness={roughness}
              metalness={metalness}
              envMapIntensity={1.2}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * Catalog GLBs are optional in prototype mode. Keep loader hooks isolated in a
 * child component so an absent URL renders deterministic procedural geometry
 * instead of requesting the legacy, nonexistent `/models/ring.glb` asset.
 */
export function RingModel(props: RingModelProps) {
  return props.config.modelUrl?.trim() ? (
    <LoadedRingModel {...props} />
  ) : (
    <ProceduralRingModel {...props} />
  );
}
