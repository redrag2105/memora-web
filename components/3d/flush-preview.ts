import { Matrix4, Mesh, Quaternion, Vector3, Vector4, type Group, type Material } from "three";
import { placementLimit, type CustomPlacement } from "@/lib/design-geometry/custom-placement";
import { effectiveStoneDimensions } from "@/lib/design-geometry/placement-scale";
import type { RingSurface } from "@/lib/design-geometry/ring-surface";

/** Render-only seats in the MEMORA normalized frame. Raycasting still uses the immutable body. */
export function createFlushSeats() {
  const inverse = new Matrix4();
  const at = Array.from({ length: placementLimit }, () => new Vector4());
  const x = Array.from({ length: placementLimit }, () => new Vector4());
  const z = Array.from({ length: placementLimit }, () => new Vector4());
  const count = { value: 0 };
  function update(model: Group, surface: RingSurface, placements: readonly CustomPlacement[]) {
    count.value = 0;
    if (!model.parent || surface.status !== "ready" || !surface.flushPreview) return;
    model.parent.updateWorldMatrix(true, false);
    inverse.copy(model.parent.matrixWorld).invert();
    for (const placement of placements) {
      if (placement.setting !== "flush" || count.value === placementLimit) continue;
      const size = effectiveStoneDimensions(placement.stone, surface.mmPerModelUnit, surface.previewScale?.mmPerModelUnit);
      if (!size) continue;
      const index = count.value++;
      const rotation = new Quaternion().fromArray(placement.anchor.orientation);
      at[index].set(...placement.anchor.point, size.depth);
      const tangent = new Vector3(1, 0, 0).applyQuaternion(rotation);
      const bitangent = new Vector3(0, 0, 1).applyQuaternion(rotation);
      x[index].set(tangent.x, tangent.y, tangent.z, size.width * .53);
      z[index].set(bitangent.x, bitangent.y, bitangent.z, size.length * .53);
      if (placement.stone.cut === "square") z[index].w *= -1;
    }
  }
  function install(model: Group, paths: readonly number[][]) {
    const materials = new Set<Material>();
    for (const path of paths) {
      const body = path.reduce((node: Group | undefined, index) => node?.children[index] as Group | undefined, model);
      if (body instanceof Mesh) for (const material of Array.isArray(body.material) ? body.material : [body.material]) materials.add(material);
    }
    const restore = Array.from(materials, (material) => {
      const original = material.onBeforeCompile;
      const cacheKey = material.customProgramCacheKey;
      material.onBeforeCompile = function (shader, renderer) {
        original.call(this, shader, renderer);
        Object.assign(shader.uniforms, { memoraSeatCount: count, memoraSeatFrame: { value: inverse },
          memoraSeatAt: { value: at }, memoraSeatX: { value: x }, memoraSeatZ: { value: z } });
        shader.vertexShader = `uniform mat4 memoraSeatFrame; varying vec3 memoraSeatPoint;\n${shader.vertexShader}`.replace(
          "#include <project_vertex>", "memoraSeatPoint = (memoraSeatFrame * modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>");
        shader.fragmentShader = `uniform int memoraSeatCount; uniform vec4 memoraSeatAt[${placementLimit}];\n` +
          `uniform vec4 memoraSeatX[${placementLimit}]; uniform vec4 memoraSeatZ[${placementLimit}]; varying vec3 memoraSeatPoint;\n` +
          shader.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
            for (int i = 0; i < ${placementLimit}; i++) {
              if (i >= memoraSeatCount) break;
              vec3 p = memoraSeatPoint - memoraSeatAt[i].xyz;
              vec3 tx = memoraSeatX[i].xyz;
              vec3 tz = memoraSeatZ[i].xyz;
              float h = dot(p, cross(tz, tx));
              float depth = memoraSeatAt[i].w;
              vec2 uv = abs(vec2(dot(p, tx) / memoraSeatX[i].w, dot(p, tz) / memoraSeatZ[i].w));
              bool inside = memoraSeatZ[i].w < 0.0 ? max(uv.x, uv.y) < 1.0 : dot(uv, uv) < 1.0;
              if (inside && h > -depth && h < depth * 0.55) discard;
            }`);
      };
      const previousKey = cacheKey.call(material);
      material.customProgramCacheKey = () => `${previousKey}:memora-seat-v1`;
      material.needsUpdate = true;
      return () => {
        material.onBeforeCompile = original;
        material.customProgramCacheKey = cacheKey;
        material.needsUpdate = true;
      };
    });
    return () => restore.forEach((reset) => reset());
  }
  return { install, update };
}
