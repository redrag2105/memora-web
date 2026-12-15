import { useEffect, useMemo, useRef } from "react";
import { Lightformer } from "@react-three/drei";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import {
  Color, CubeCamera, DataTexture, DoubleSide, HalfFloatType, LinearFilter, Mesh, MeshBasicMaterial, Scene, WebGLCubeRenderTarget,
} from "three";

const softboxes = [
  { position: [-3.8, 3.1, 3.9], day: [7.2, 5.8], dusk: [4.4, 4.8], dayColor: "#fff9ef", nightColor: "#ffeddb", power: [2.93, 3.0] },
  { position: [-.3, 5.3, .9], day: [7.4, 3.25], dusk: [7.9, 1.35], dayColor: "#fffdf5", nightColor: "#ffe9cd", power: [2.04, 3.45] },
  { position: [4.25, 2.25, -2.8], day: [3.8, 5.9], dusk: [2.05, 5.8], dayColor: "#edf5ff", nightColor: "#c6defe", power: [1.72, 2.82] },
  { position: [1.1, 1.5, -5], day: [7.8, 4.35], dusk: [7.2, 2.9], dayColor: "#ecf2fa", nightColor: "#deedfc", power: [1.48, 1.86] },
  { position: [-.2, -3.65, 1.4], day: [7.9, 4.7], dusk: [6.3, 3.8], dayColor: "#f3ece4", nightColor: "#e3cfbd", power: [1.44, 1.29] },
  { position: [3.8, -.45, 3.3], day: [3, 4.4], dusk: [2.1, 4.7], dayColor: "#fff7ee", nightColor: "#e4ecf9", power: [1.06, 1.27] },
] as const;

export const blend = (day: number, night: number, amount: number) => day + (night - day) * amount;
const lampColors = softboxes.map(({ dayColor, nightColor, power }) => ({
  day: new Color(dayColor), night: new Color(nightColor), initial: new Color(dayColor).multiplyScalar(power[0]),
}));
const daylight = new Color("#848589");
const midnight = new Color("#515965");
const daylightFlag = new Color("#696369");
const midnightFlag = new Color("#24232a");

function diffusionTexture() {
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const t = Math.min(1, Math.min(x, y, size - 1 - x, size - 1 - y) / 13);
      const horizontal = 2 * x / (size - 1) - 1;
      const vertical = 2 * y / (size - 1) - 1;
      const falloff = 1 - .27 * horizontal ** 2 - .16 * vertical ** 2;
      const pixel = (y * size + x) * 4;
      pixels.fill(Math.round(255 * t * t * (3 - 2 * t) * falloff), pixel, pixel + 4);
    }
  }
  const texture = new DataTexture(pixels, size, size);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function useAtelierEnvironment() {
  const gl = useThree(({ gl }) => gl);
  const lamps = useRef<(Mesh | null)[]>([]);
  const dirty = useRef(true);
  const look = useRef(0);
  const setup = useMemo(() => {
    const room = new Scene();
    const fill = daylight.clone();
    room.background = fill;
    const target = new WebGLCubeRenderTarget(128, { type: HalfFloatType });
    return { room, fill, target, camera: new CubeCamera(.1, 24, target), mask: diffusionTexture() };
  }, []);

  useEffect(() => () => { setup.target.dispose(); setup.mask.dispose(); }, [setup]);

  // Rotation and concept changes reuse the probe. Only a lighting switch rebuilds it.
  useFrame(() => {
    if (!dirty.current) return;
    const amount = look.current;
    setup.fill.lerpColors(daylight, midnight, amount);
    softboxes.forEach(({ day, dusk, power }, index) => {
      const lamp = lamps.current[index];
      if (!(lamp?.material instanceof MeshBasicMaterial)) return;
      const colors = lampColors[index];
      lamp.scale.set(blend(day[0], dusk[0], amount), blend(day[1], dusk[1], amount), 1);
      lamp.material.color.lerpColors(colors.day, colors.night, amount).multiplyScalar(blend(power[0], power[1], amount));
    });
    const flag = lamps.current[softboxes.length];
    if (flag?.material instanceof MeshBasicMaterial) flag.material.color.lerpColors(daylightFlag, midnightFlag, amount);
    setup.camera.update(gl, setup.room);
    dirty.current = false;
  });

  function shade(amount: number) {
    look.current = amount;
    dirty.current = true;
  }

  const environment = <>
    <primitive object={setup.target.texture} attach="environment" dispose={null} />
    {createPortal(<>
      {softboxes.map(({ position, day }, index) => (
        <Lightformer key={index} position={[...position]} scale={[day[0], day[1], 1]} target ref={(mesh) => { lamps.current[index] = mesh; }}>
          <meshBasicMaterial color={lampColors[index].initial} alphaMap={setup.mask} transparent depthWrite={false}
            toneMapped={false} side={DoubleSide} />
        </Lightformer>
      ))}
      <Lightformer position={[-3.7, .6, 2.45]} scale={[1.2, 4.7, 1]} target
        color={daylightFlag} ref={(mesh) => { lamps.current[softboxes.length] = mesh; }} />
    </>, setup.room)}
  </>;
  return { environment, shade };
}
