// Run from memora-web after changing the light rigs or upgrading Three.js.
// Render the expensive GGX convolution once, outside the storefront.
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  await page.route("http://localhost/**", async route => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (!file) return route.fulfill({ contentType: "text/html", body: "<!doctype html>" });
    if (!["three.module.js", "three.core.js"].includes(file)) return route.abort();
    await route.fulfill({ contentType: "text/javascript", body: await readFile("node_modules/three/build/" + file) });
  });
  await page.goto("http://localhost/");
  for (const name of ["journey", "day", "night"]) {
    const bytes = await page.evaluate(async name => {
      const { Scene, Color, Mesh, PlaneGeometry, MeshBasicMaterial, DoubleSide, WebGLRenderer,
        DataTexture, LinearFilter, CubeCamera, HalfFloatType, WebGLCubeRenderTarget, PMREMGenerator } = await import("/three.module.js");
      const renderer = new WebGLRenderer();
      const scene = new Scene();
      const target = new WebGLCubeRenderTarget(name === "journey" ? 256 : 128, { type: HalfFloatType });
      function lamp(position, size, color, power, rotation, alphaMap) {
        const mesh = new Mesh(new PlaneGeometry(), new MeshBasicMaterial({
          color: new Color(color).multiplyScalar(power), side: DoubleSide, toneMapped: false,
          alphaMap: alphaMap ?? null, transparent: !!alphaMap, depthWrite: !alphaMap,
        }));
        mesh.position.set(...position);
        mesh.scale.set(...size, 1);
        if (rotation) mesh.rotation.set(...rotation);
        else mesh.lookAt(0, 0, 0);
        scene.add(mesh);
      }
      if (name === "journey") {
        scene.background = new Color("#857969");
        lamp([1,4,3], [6,2], "#fff6e4", 4.6, [Math.PI/3,0,-.25]);
        lamp([-3,2,-2], [4,6], "#e0edff", 2.55, [0,-.95,-.25]);
        lamp([2,1,-4], [6,.8], "#fff9ed", 3, [0,.4,0]);
        lamp([1,-2,1], [6,4], "#ffecd9", 1.3, [-Math.PI/2,0,0]);
      } else {
        const softboxes = [
          { position: [-3.8, 3.1, 3.9], day: [7.2, 5.8], dusk: [4.4, 4.8], dayColor: "#fff9ef", nightColor: "#ffeddb", power: [2.93, 3.0] },
          { position: [-.3, 5.3, .9], day: [7.4, 3.25], dusk: [7.9, 1.35], dayColor: "#fffdf5", nightColor: "#ffe9cd", power: [2.04, 3.45] },
          { position: [4.25, 2.25, -2.8], day: [3.8, 5.9], dusk: [2.05, 5.8], dayColor: "#edf5ff", nightColor: "#c6defe", power: [1.72, 2.82] },
          { position: [1.1, 1.5, -5], day: [7.8, 4.35], dusk: [7.2, 2.9], dayColor: "#ecf2fa", nightColor: "#deedfc", power: [1.48, 1.86] },
          { position: [-.2, -3.65, 1.4], day: [7.9, 4.7], dusk: [6.3, 3.8], dayColor: "#f3ece4", nightColor: "#e3cfbd", power: [1.44, 1.29] },
          { position: [3.8, -.45, 3.3], day: [3, 4.4], dusk: [2.1, 4.7], dayColor: "#fff7ee", nightColor: "#e4ecf9", power: [1.06, 1.27] },
        ];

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
        const night = name === "night";
        scene.background = new Color(night ? "#515965" : "#848589");
        const mask = diffusionTexture();
        for (const box of softboxes) lamp(box.position, night ? box.dusk : box.day,
          night ? box.nightColor : box.dayColor, box.power[Number(night)], null, mask);
        lamp([-3.7,.6,2.45], [1.2,4.7], night ? "#24232a" : "#696369", 1);
      }
      new CubeCamera(.1, 24, target).update(renderer, scene);
      const atlas = new PMREMGenerator(renderer).fromCubemap(target.texture);
      const pixels = new Uint16Array(atlas.width * atlas.height * 4);
      renderer.readRenderTargetPixels(atlas, 0, 0, atlas.width, atlas.height, pixels);
      if (!pixels.some(Boolean)) throw new Error("Missing probe");
      // Keep six mantissa bits. The packed atlas is linear RGBA16F, in native WebGL row order.
      const binary = new Uint8Array(pixels.buffer);
      let text = "";
      for (let i = 0; i < binary.length; i += 2) binary[i] &= 0xf0;
      for (let i = 0; i < binary.length; i += 8192) text += String.fromCharCode(...binary.subarray(i, i + 8192));
      renderer.dispose();
      return btoa(text);
    }, name);
    const packed = gzipSync(Buffer.from(bytes, "base64"), { level: 9 });
    await writeFile("public/showcase/assembly/" + name + ".probe", packed);
    console.log(name, packed.length);
  }
} finally {
  await browser.close();
}
