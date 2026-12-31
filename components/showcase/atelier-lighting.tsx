import { use, useEffect, useMemo } from "react";
import { CubeUVReflectionMapping, DataTexture, HalfFloatType, LinearFilter, RGBAFormat } from "three";

export const blend = (day: number, night: number, amount: number) => day + (night - day) * amount;

// Generated with scripts/bake-showcase-lighting.mjs. Only cache the immutable
// bytes. Each Canvas owns its upload and releases it when the stage unmounts.
type Rig = "journey" | "day" | "night";
const probes = new Map<Rig, Promise<Uint16Array>>();
function readProbe(name: Rig) {
  const cached = probes.get(name);
  if (cached) return cached;
  const request = fetch("/showcase/assembly/" + name + ".probe").then(async response => {
    if (!response.ok || !response.body) throw new Error("Showcase lighting unavailable");
    const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
    const data = new Uint16Array(await new Response(stream).arrayBuffer());
    const edge = name === "journey" ? 256 : 128;
    if (data.length !== edge * edge * 3 * 4 * 4) throw new Error("Invalid reflection atlas");
    return data;
  });
  probes.set(name, request);
  return request;
}

function atlas(data: Uint16Array, edge: number) {
  const texture = new DataTexture(data, edge * 3, edge * 4, RGBAFormat, HalfFloatType);
  texture.mapping = CubeUVReflectionMapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function useJourneyEnvironment() {
  const pixels = use(readProbe("journey"));
  const texture = useMemo(() => atlas(pixels, 256), [pixels]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

export function useAtelierEnvironment() {
  const day = use(readProbe("day"));
  const night = use(readProbe("night"));
  const texture = useMemo(() => atlas(day.slice(), 128), [day]);
  useEffect(() => () => texture.dispose(), [texture]);

  const shade = (amount: number) => shadeAtlas(texture, day, night, amount);
  return { environment: <primitive object={texture} attach="environment" dispose={null} />, shade };
}

function shadeAtlas(texture: DataTexture, day: Uint16Array, night: Uint16Array, amount: number) {
  // Positive half floats interpolate approximately in exposure space. Only
  // update on the theme tween, never on camera movement or scrolling.
  const out = texture.image.data as Uint16Array;
  if (amount === 0 || amount === 1) out.set(amount === 1 ? night : day);
  else for (let i = 0; i < out.length; i++) out[i] = blend(day[i], night[i], amount);
  texture.needsUpdate = true;
}
