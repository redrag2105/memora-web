import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.MEMORA_STUDIO_QA_URL ?? "http://localhost:5176";
const output = "coverage/mnk-p4-hardening";
const bar = "044cd74f-3d57-46d6-8d6e-08ab9d674b0e";
const publishedVariant = process.env.MEMORA_STUDIO_QA_VARIANT ?? "fa3be0fb-e9e9-4eb9-b79a-486ff19b96df";
const chapter = process.env.MEMORA_STUDIO_QA_CHAPTER ?? "nocturne";
const catalogGlb = process.env.MEMORA_STUDIO_QA_CATALOG_GLB;
const report = { checks: [], screenshots: [], errors: [] };

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.MEMORA_STUDIO_QA_BROWSER ?? "msedge",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce",
  recordVideo: { dir: output, size: { width: 1000, height: 650 } } });
await context.route("**/api/**", (request) => {
  const path = new URL(request.request().url()).pathname;
  if (path === "/api/account/session") return request.fulfill({
    json: { state: "signed-in", account: { id: "atelier-lens-regression", email: "qa@example.invalid", fullName: "QA" } },
  });
  if (path === "/api/catalog/estimate") return request.fulfill({
    json: { currency: "VND", estimatedTotal: 7200000, breakdown: { baseBlankPrice: 7200000, personalizationFee: 0, resizeFee: 0 } },
  });
  return request.request().method() === "GET" ? request.continue() : request.fulfill({ status: 403 });
});
if (catalogGlb) {
  await context.route("**/BAR_001_SW.glb*", (route) => route.fulfill({ path: catalogGlb, contentType: "model/gltf-binary",
    headers: { "access-control-allow-origin": "*" } }));
}
const page = await context.newPage();
page.setDefaultTimeout(30_000);
page.on("pageerror", (error) => report.errors.push(error.message));
const button = (name) => page.getByRole("button", { name, exact: true });
const open = (path) => page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 210_000 });
const photo = (mode) => page.locator(`[data-photo-view="${mode}"][data-current="true"] img`);
const openPhoto = async (control, mode) => {
  await expect(async () => {
    if (await photo(mode).isVisible()) return;
    await button(control).click();
    await expect(photo(mode)).toBeVisible({ timeout: 8_000 });
  }).toPass({ timeout: 60_000, intervals: [250, 1000] });
};
const capture = async (name) => {
  const path = `${output}/${name}.png`;
  await page.screenshot({ path });
  report.screenshots.push(path);
};

try {
  await open("/qa/geometry/technical");
  await expect(page.getByRole("heading", { name: "Technical geometry inspection" })).toBeVisible();
  await expect(page.getByText(/BODY fixture tag.*faces/)).toBeVisible({ timeout: 45_000 });
  await expect(page.getByText(/0\.\d+ model units/)).toBeVisible();
  const canvas = page.locator("canvas").first();
  await canvas.evaluate((element) => { window.qaTechnicalCanvas = element; });
  await button("Wireframe").click();
  await expect(button("Wireframe")).toHaveAttribute("aria-pressed", "true");
  await button("Normals").click();
  await button("MEMORA_RING_BODY").click();
  await button("Visible").click();
  await expect(button("Visible")).toHaveAttribute("aria-pressed", "false");
  await button("Solo").click();
  await expect(button("Visible")).toHaveAttribute("aria-pressed", "true");
  await button("Restore all").click();
  await expect(button("Solo")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText(/Blender jobs and export require/)).toBeVisible();
  expect(await canvas.evaluate((element) => element === window.qaTechnicalCanvas)).toBe(true);
  await capture("technical-fixture-1440");
  report.checks.push("Development technical fixture renders real GLB with inferred dimensions, visibility and diagnostic modes, no job/export capability, stable renderer");

  await open(`/collection/${chapter}/${bar}`);
  await expect(button("On Hand view")).toBeEnabled({ timeout: 35_000 });
  await openPhoto("On Hand view", "hand");
  await openPhoto("On Model view", "female");
  await expect(button("Buy Now").first()).toBeVisible();
  await capture("pdp-regression-1440");
  report.checks.push("PDP displays Buy Now and retains both calibrated photo views");

  await open(`/design/${bar}?preset=1&collection=${chapter}&variant=${publishedVariant}&package=NONE&size=12`);
  const configure = page.getByRole("tab", { name: "Configure" });
  await expect(configure).toBeVisible({ timeout: 35_000 });
  await configure.click();
  await expect(page.locator('[data-preview-ready="true"]')).toBeVisible({ timeout: 45_000 });
  await openPhoto("On Hand", "hand");
  await openPhoto("On Model", "female");
  await expect(page.locator("[data-studio-preview-toolbar]").getByRole("button", { name: "Skin tone", exact: true })).toBeVisible();
  await capture("preset-studio-regression-1440");
  await button("3D View").click();
  await page.getByRole("tab", { name: "Customize" }).click();
  await expect(page.locator("#atelier-prompt")).toBeVisible();
  report.checks.push("Preset Configure and Customize remain reachable with the shared viewer and calibrated photo controls");
  expect(report.errors).toEqual([]);
} catch (error) {
  report.failure = error.stack;
  console.error(error);
  await page.screenshot({ path: `${output}/regression-failure.png`, timeout: 2000 }).catch(() => {});
  process.exitCode = 1;
} finally {
  await context.close();
  report.video = await page.video()?.path();
  await writeFile(`${output}/lens-regression-results.json`, JSON.stringify(report, null, 2));
  await browser.close();
}
