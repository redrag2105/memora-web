import { projectRingDrag } from "@/lib/ui/ring-arcball";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gsap } from "gsap";
import {
  bindStudioGemstoneSlots,
  showStudioGemstone,
  isGemstoneSetting,
} from "@/components/3d/studio-gemstone-model";
import { classifySurfaceMesh } from "@/components/shop-3d/biometric-default-textures";
import { loadCatalogRead } from "@/components/collection/use-catalog-request";
import { designCatalogUrl } from "@/lib/catalog/design-thumbnail";
import {
  designThumbnailScene,
  type DesignThumbnailScene,
} from "@/lib/catalog/design-thumbnail-scene";
import { generatedGlbByteLimit } from "@/lib/catalog/shape-generation";
import { studioRingSchema } from "@/lib/catalog/studio-retail";
import type { PoolDesign } from "./design-pool";
import { finish, surface } from "./surface";

async function describe(
  item: PoolDesign,
): Promise<DesignThumbnailScene | undefined> {
  if (item.privateShape)
    return { ...item.privateShape, privateAsset: true, gemstones: [] };
  if (!item.preview) return;
  const catalog = studioRingSchema.parse(
    await loadCatalogRead(designCatalogUrl(item.preview)),
  );
  return designThumbnailScene(item.preview, catalog);
}

function release(root: T.Group) {
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    obj.geometry.dispose();
    for (const mat of [obj.material].flat()) {
      for (const value of Object.values(mat))
        if (value instanceof T.Texture) value.dispose();
      mat.dispose();
    }
  });
}

function mount(source: T.Group, config: DesignThumbnailScene) {
  const model = source.clone(true);
  const slots = bindStudioGemstoneSlots(model, config.anchors);
  const cleanups: (() => void)[] = [];
  model.traverse((obj) => {
    if (
      obj instanceof T.Mesh &&
      (classifySurfaceMesh(obj.name) || obj.name.toLowerCase().includes("gem"))
    )
      obj.visible = false;
  });
  for (const gem of config.gemstones) {
    const result = showStudioGemstone(slots, gem);
    if (result.clear) cleanups.push(result.clear);
  }
  const metal =
    config.metalColor === "#c9a227"
      ? [1, 0.785, 0.426]
      : config.metalColor === "#b76e79"
        ? [1, 0.71, 0.589]
        : new T.Color(config.metalColor).convertLinearToSRGB().toArray();
  const materials = new Map<string, T.ShaderMaterial>();
  const bounds = new T.Box3();
  model.updateMatrixWorld();
  model.traverseVisible((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    obj.geometry.computeBoundingBox();
    if (obj.geometry.boundingBox)
      bounds.union(
        obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld),
      );
    const replace = (mat: T.Material) => {
      const stone =
        /diamond|sapphire|stone|brilliant/i.test(mat.name) ||
        (/gem/i.test(obj.name) && !isGemstoneSetting(obj.name));
      const rgb =
        stone && mat instanceof T.MeshStandardMaterial
          ? mat.color.clone().convertLinearToSRGB().toArray()
          : metal;
      const engraved = /fingerprint/i.test(mat.name);
      const key = String(rgb) + stone + engraved;
      if (!materials.has(key))
        materials.set(key, finish(rgb, Number(stone), Number(engraved)));
      return materials.get(key)!;
    };
    obj.material = Array.isArray(obj.material)
      ? obj.material.map(replace)
      : replace(obj.material);
  });
  const size = bounds.getSize(new T.Vector3());
  const span = Math.max(size.x, size.y, size.z);
  if (!span) throw Error("Missing ring geometry");
  // A raised setting shifts the box center away from the finger hole.
  // Prefer the authored origin when it lies inside the central opening.
  const center = bounds.getCenter(new T.Vector3());
  const axisOrigin = center.length() <= span * 0.16 ? new T.Vector3() : center;
  model.position.sub(axisOrigin);
  const pose = new T.Group();
  pose.add(model);
  const pivot = new T.Group(),
    spin = new T.Group();
  pivot.add(spin);
  spin.add(pose);
  // Face-on bands have almost no visible relief. Present the shoulders in three-quarter view.
  if (size.z < 0.62 * span && size.y < size.x * 1.12)
    pose.rotation.set(0.86, -0.27, 0.29, "ZXY");
  spin.scale.setScalar(270 / span);
  return {
    pivot,
    spin,
    dispose() {
      pivot.removeFromParent();
      cleanups.forEach((clear) => clear());
      materials.forEach((m) => m.dispose());
    },
  };
}

type Ring = ReturnType<typeof mount>;
const smooth = (p: number) => T.MathUtils.smoothstep(p, 0, 1);

export async function createPool(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  heldIndex: () => number | undefined,
) {
  const texture = await new T.TextureLoader().loadAsync(
    "/showcase/design-pool.webp",
  );
  if (signal.aborted) {
    texture.dispose();
    return;
  }
  const stage = surface(canvas, texture);
  const loader = new GLTFLoader(
    new T.LoadingManager().setURLModifier((url) => {
      if (!url.startsWith("blob:") && !url.startsWith("data:"))
        throw Error("Embedded assets only");
      return url;
    }),
  );
  const assets = new Map<string, Promise<T.Group>>();
  const angles = new Map<string, T.Quaternion>();
  let rings: (Ring | null)[] = [],
    ids: string[] = [],
    motion: gsap.core.Tween | undefined;
  let scale = 1;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const host = canvas.parentElement!;
  const targets = () =>
    Array.from(host.querySelectorAll<HTMLButtonElement>("[data-rotate]"));
  let active = -1;
  const focusProgress = { value: 0 };
  let focusTween: gsap.core.Tween | undefined;
  // Keep the waterline and the arcball independent of the small vertical drift.
  // The parent pivot still owns the full dive, focus and surfacing transforms.
  let visible = false;
  // Each model keeps its own phase, including through long holds and release.
  const elapsed = new WeakMap<Ring, number>();
  let previous = 0;
  let frame = 0;
  function driftOffset(ring: Ring, index: number) {
    const seconds = elapsed.get(ring) ?? 0;
    const phase = seconds * Math.PI * 2 / (8 + index * 0.65) + index * 2.4;
    return smooth(seconds / 1.6) * Math.min(5.5, 6 / scale) * Math.sin(phase);
  }
  function drift(now: number) {
    if (signal.aborted) return;
    frame = requestAnimationFrame(drift);
    if (now - previous < 1000 / 30 - 1) return;
    const dt = Math.min(now - previous, 80) / 1000;
    previous = now;
    if (motion?.isActive() || focusTween?.isActive()) return;
    const held = heldIndex();
    let moved = false;
    rings.forEach((ring, index) => {
      if (!ring?.pivot.visible || index === held) return;
      elapsed.set(ring, (elapsed.get(ring) ?? 0) + dt);
      ring.spin.position.y = driftOffset(ring, index);
      moved = true;
    });
    if (moved) stage.draw();
  }
  function syncDrift() {
    cancelAnimationFrame(frame);
    if (reduced.matches) {
      rings.forEach(ring => {
        if (!ring) return;
        elapsed.delete(ring);
        ring.spin.position.y = 0;
      });
      stage.draw();
    } else if (!signal.aborted && visible && !document.hidden && rings.some(Boolean)) {
      previous = performance.now();
      frame = requestAnimationFrame(drift);
    }
  }
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncDrift();
  });
  visibility.observe(canvas);
  document.addEventListener("visibilitychange", syncDrift, { signal });
  reduced.addEventListener("change", syncDrift, { signal });

  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const rect = canvas.getBoundingClientRect();
    const anchors = targets();
    const anchor = anchors[active];
    const pad = host.querySelector<HTMLElement>("[data-focus-target]")!;
    const t = focusProgress.value;
    const base = anchors[0]?.offsetWidth || 150;
    scale = (base + (pad.offsetWidth - base) * t) / 300;
    if (anchor) {
      const dx = pad.offsetLeft - anchor.offsetLeft;
      const dy = pad.offsetTop - anchor.offsetTop;
      anchor.style.transform =
        "translate(-50%,-50%) translate(" +
        dx * t +
        "px," +
        dy * t +
        "px) scale(" +
        (scale * 300) / base +
        ")";
    }
    stage.resize(w / scale, h / scale);
    rings.forEach((ring, i) => {
      if (!ring || !anchors[i]) return;
      ring.spin.position.y = driftOffset(ring, i);
      const other = i !== active;
      ring.pivot.visible = !other || t < 0.97;
      ring.pivot.scale.setScalar(
        other ? Math.max(0.001, 1 - smooth(t * 1.65)) : 1,
      );
      const b = anchors[i].getBoundingClientRect();
      ring.pivot.position.x =
        (b.left + b.width / 2 - rect.left - w / 2) / scale;
      ring.pivot.position.y =
        (h / 2 - (b.top + b.height / 2 - rect.top)) / scale;
    });
    stage.draw();
  }
  function focus(index: number) {
    // Finish any remaining surface wake before changing the camera.
    if (motion?.isActive()) motion.progress(1);
    if (index >= 0 && active >= 0 && active !== index) focusTween?.progress(1);
    focusTween?.kill();
    if (index >= 0) active = index;
    focusTween = gsap.to(focusProgress, {
      value: index < 0 ? 0 : 1,
      duration: reduced.matches ? 0 : 0.74,
      ease: "power3.inOut",
      onUpdate: resize,
      onComplete: () => {
        if (index < 0) {
          targets().forEach((button) =>
            button.style.removeProperty("transform"),
          );
          active = -1;
        }
        resize();
      },
    });
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  function fetchModel(config: DesignThumbnailScene) {
    const key = config.privateAsset ? config.key : config.modelUrl;
    const hit = assets.get(key);
    if (hit) {
      assets.delete(key);
      assets.set(key, hit);
      return hit;
    }
    const request = (async () => {
      const res = await fetch(config.modelUrl, {
        signal,
        credentials: "same-origin",
        cache: config.privateAsset ? "no-store" : "default",
      });
      if (
        !res.ok ||
        (config.privateAsset &&
          !res.headers.get("content-type")?.startsWith("model/gltf-binary"))
      )
        throw Error("Preview unavailable");
      if (Number(res.headers.get("content-length")) > generatedGlbByteLimit)
        throw Error("Invalid preview");
      const buffer = await res.arrayBuffer();
      if (!buffer.byteLength || buffer.byteLength > generatedGlbByteLimit)
        throw Error("Invalid preview");
      signal.throwIfAborted();
      const { scene } = await loader.parseAsync(buffer, "");
      if (signal.aborted) {
        release(scene);
        signal.throwIfAborted();
      }
      return scene;
    })();
    assets.set(key, request);
    request.catch(() => assets.delete(key));
    return request;
  }
  const before = new T.Vector3(),
    after = new T.Vector3();
  const delta = new T.Quaternion();
  function turn(i: number, x: number, y: number, fromX = 0, fromY = 0) {
    const ring = rings[i];
    if (!ring) return;
    // Same virtual sphere as Product Details. Our camera stays fixed, so
    // apply the inverse of its orbit to the model, in screen space.
    const radius = Math.max(32, 135 * scale);
    fromY += ring.spin.position.y * scale;
    projectRingDrag(fromX, fromY, radius, before);
    projectRingDrag(fromX + x, fromY + y, radius, after);
    delta.setFromUnitVectors(before, after);
    ring.spin.quaternion.premultiply(delta).normalize();
    angles.set(ids[i], ring.spin.quaternion.clone());
    stage.draw();
  }
  async function page(
    items: PoolDesign[],
    swap: (ready: boolean[]) => void,
    initial: boolean,
  ) {
    if (active >= 0) focusTween?.progress(1);
    const configs = await Promise.all(
      items.map((item) => describe(item).catch(() => undefined)),
    );
    if (signal.aborted) return;
    const incoming = await Promise.all(
      configs.map(async (config) => {
        if (!config) return null;
        try {
          return mount(await fetchModel(config), config);
        } catch {
          return null;
        }
      }),
    );
    if (signal.aborted) {
      incoming.forEach((r) => r?.dispose());
      return;
    }
    // A second page change may interrupt the previous wake after the new rings have surfaced.
    motion?.kill();
    for (const wake of stage.wake) wake.set(0, 0, 0, 0);
    const switchPage = () => {
      rings.forEach((r) => r?.dispose());
      rings = incoming;
      ids = items.map((item) => item.id);
      rings.forEach((ring, i) => {
        if (!ring) return;
        const angle = angles.get(ids[i]);
        if (angle) ring.spin.quaternion.copy(angle);
        stage.scene.add(ring.pivot);
      });
      syncDrift();
      swap(rings.map(Boolean));
      resize();
      // Keep a warm return page without accumulating every visited model.
      while (assets.size > 8) {
        const key = assets.keys().next().value!;
        assets.get(key)?.then(release, () => {});
        assets.delete(key);
      }
    };
    const layer = host.querySelector<HTMLElement>("[data-labels]")!;
    if (initial || reduced.matches) {
      switchPage();
      rings.forEach((r) => {
        if (r) r.pivot.position.z = 134;
      });
      stage.draw();
      return;
    }
    const clock = { t: 0 };
    let changed = false;
    const emit = (ring: Ring, i: number, age: number) => {
      const { x, y } = ring.pivot.position;
      const amplitude = 1.02 * smooth(age / 0.135) * (1 - smooth(age / 0.88));
      stage.wake[i].set(x, y, 94 + age * 312, amplitude);
    };
    const leaving = rings.map(Boolean);
    const descent = 0.59;
    await new Promise<void>((resolve) => {
      motion = gsap.to(clock, {
        t: 1.72,
        duration: 1.72,
        ease: "none",
        onInterrupt: resolve,
        onComplete: () => {
          for (const wake of stage.wake) wake.set(0, 0, 0, 0);
          stage.draw();
          resolve();
        },
        onUpdate() {
          const t = clock.t;
          if (t >= descent && !changed) {
            changed = true;
            switchPage();
          }
          const travel = t - descent;
          layer.style.opacity = String(
            changed ? smooth((travel - 0.17) / 0.27) : 1 - smooth(t / 0.24),
          );
          if (changed)
            for (let i = 0; i < 4; i++) {
              const w = stage.wake[i],
                age = t - 0.09 - i * 0.035;
              w.z = 94 + age * 312;
              w.w = leaving[i] ? 1.02 * (1 - smooth(age / 0.88)) : 0;
            }
          rings.forEach((ring, i) => {
            if (!ring) return;
            const age = (changed ? travel : t) - i * 0.035;
            const p = T.MathUtils.clamp(age / (changed ? 0.78 : 0.47), 0, 1);
            // Damped return past the waterline, then settle at the exact rest pose.
            const d = changed ? Math.pow(1 - p, 3) * (1 - 2.17 * p) : smooth(p);
            ring.pivot.position.z = 134 - 663 * d;
            ring.pivot.rotation.set(
              d * 0.38,
              d * 0.2,
              d * (i % 2 ? 0.23 : -0.23),
            );
            emit(ring, changed ? i + 4 : i, age - (changed ? 0.11 : 0.09));
          });
          stage.draw();
          // Unlock on the first fully legible frame, before the residual waves finish.
          if (travel >= 0.44) resolve();
        },
      });
    });
    if (!changed) incoming.forEach((r) => r?.dispose());
  }
  signal.addEventListener(
    "abort",
    () => {
      motion?.kill();
      focusTween?.kill();
      observer.disconnect();
      visibility.disconnect();
      cancelAnimationFrame(frame);
      rings.forEach((r) => r?.dispose());
      assets.forEach((task) => task.then(release, () => {}));
      assets.clear();
      stage.dispose();
    },
    { once: true },
  );
  return { page, turn, focus };
}
