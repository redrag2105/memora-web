import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, NoColorSpace, RGBAFormat,
  UnsignedByteType, type Mesh,
} from "three";

export const engravingTextureSize = 1024;
const neutralSlope = 128;
const grooveDepthMm = 0.035;
const wallSlopeLimit = 0.46;

export function engravingReliefPixels(rgba: Uint8ClampedArray, width: number, height: number) {
  const depth = new Float32Array(width * height);
  for (let i = 0; i < depth.length; i += 1) {
    const ink = rgba[i * 4 + 3] / 255;
    // Blend fractional coverage into a shallow wall without expanding the SVG silhouette.
    depth[i] = -(0.65 * ink + 0.35 * ink * ink * (3 - 2 * ink));
  }
  const relief = new Uint8Array(width * height * 4);
  const profile = (x: number, y: number) => x < 0 || x >= width || y < 0 || y >= height ? 0 : depth[y * width + x];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const nw = profile(x - 1, y - 1), ne = profile(x + 1, y - 1);
      const sw = profile(x - 1, y + 1), se = profile(x + 1, y + 1);
      // Smooth only the slope across a one-texel neighborhood, never the artwork coverage.
      const du = (ne - nw + se - sw) * 0.25 + (profile(x + 1, y) - profile(x - 1, y)) * 0.5;
      const dv = (sw - nw + se - ne) * 0.25 + (profile(x, y + 1) - profile(x, y - 1)) * 0.5;
      relief[offset] = neutralSlope + Math.round(127 * du);
      relief[offset + 1] = neutralSlope + Math.round(127 * dv);
      relief[offset + 2] = Math.round(-255 * depth[y * width + x]);
      relief[offset + 3] = 255;
    }
  }
  return relief;
}

export function engravingReliefTexture(rgba: Uint8ClampedArray, width: number, height: number) {
  return textureFromReliefPixels(engravingReliefPixels(rgba, width, height), width, height);
}

export function textureFromReliefPixels(pixels: Uint8Array, width: number, height: number) {
  const texture = new DataTexture(pixels, width, height, RGBAFormat, UnsignedByteType);
  texture.name = "Studio engraving relief";
  texture.colorSpace = NoColorSpace;
  texture.flipY = false;
  texture.generateMipmaps = true;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function engravingDepthUv(mmPerUvUnit: number, footprintMm: number) {
  return Math.min(grooveDepthMm, footprintMm * 0.018) / mmPerUvUnit;
}

// The gradient is evaluated after Three applies the authored normal or bump map.
// UV derivatives turn the signed slope into a view-space surface gradient at any orientation.
const surfaceGradient = /* glsl */ `
  varying vec2 vMemoraEngravingUv;
  uniform sampler2D memoraGroove;
  uniform float memoraDepthUv;
  uniform float memoraEngravingEdge;
  uniform float memoraEngravingContrast;

  vec3 memoraSurfaceGradient( vec2 texelSlope, vec3 surfaceNormal ) {
    vec3 px = dFdx( -vViewPosition );
    vec3 py = dFdy( -vViewPosition );
    vec2 tx = dFdx( vMemoraEngravingUv );
    vec2 ty = dFdy( vMemoraEngravingUv );
    float uvDet = tx.x * ty.y - tx.y * ty.x;
    if ( abs( uvDet ) < 1e-12 ) return vec3( 0.0 );
    vec3 pu = ( px * ty.y - py * tx.y ) / uvDet;
    vec3 pv = ( py * tx.x - px * ty.x ) / uvDet;
    vec3 dualU = cross( pv, surfaceNormal );
    vec3 dualV = cross( surfaceNormal, pu );
    float area = dot( pu, dualU );
    if ( abs( area ) < 1e-9 ) return vec3( 0.0 );
    float normalizedDepth = memoraDepthUv * sqrt( abs( area ) );
    vec3 slope = ( dualU * texelSlope.x + dualV * texelSlope.y ) * ( normalizedDepth / area );
    return slope * min( 1.0, ${wallSlopeLimit} / max( length( slope ), 1e-5 ) );
  }
`;

export function bindStudioRelief(mesh: Mesh) {
  const base = mesh.material;
  if (!(base instanceof MeshStandardMaterial)) return;
  const material = base.clone();
  // The ring's existing color tween updates this instance and its ordinary surface together.
  material.color = base.color;
  const groove = { value: null as DataTexture | null };
  const depth = { value: 0 };
  const edge = { value: 1.04 }, contrast = { value: 0.18 };
  material.customProgramCacheKey = () => "memora-studio-recessed-v3";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.memoraGroove = groove;
    shader.uniforms.memoraDepthUv = depth;
    shader.uniforms.memoraEngravingEdge = edge;
    shader.uniforms.memoraEngravingContrast = contrast;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vMemoraEngravingUv;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvMemoraEngravingUv = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${surfaceGradient}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        vec3 engravingSample = texture2D( memoraGroove, vMemoraEngravingUv ).rgb;
        float engravingReveal = 1.0 - smoothstep( memoraEngravingEdge - 0.025, memoraEngravingEdge, vMemoraEngravingUv.x );
        engravingSample.b *= engravingReveal;
        diffuseColor.rgb *= 1.0 - memoraEngravingContrast * engravingSample.b;
        roughnessFactor = mix( roughnessFactor, min( 1.0, roughnessFactor + 0.26 ), engravingSample.b );
      `)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec2 engravingSlope = ( engravingSample.rg * 255.0 - ${neutralSlope}.0 ) * engravingReveal / 127.0;
        vec3 engravingGradient = memoraSurfaceGradient( engravingSlope, nonPerturbedNormal );
        normal = normalize( normal - engravingGradient );
      `)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        float grooveOcclusion = 1.0 - 0.42 * engravingSample.b;
        reflectedLight.directSpecular *= grooveOcclusion;
        reflectedLight.indirectSpecular *= grooveOcclusion;
      `);
  };
  let disposed = false;
  return {
    reveal(uvEdge: number, inkContrast: number) {
      edge.value = uvEdge;
      contrast.value = inkContrast;
    },
    apply(texture: DataTexture, depthUv: number) {
      if (disposed) return;
      groove.value = texture;
      depth.value = depthUv * texture.image.width * 0.5;
      mesh.material = material;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (mesh.material === material) mesh.material = base;
      groove.value = null;
      material.dispose();
    },
  };
}
