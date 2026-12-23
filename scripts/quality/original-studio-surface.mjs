import { chromium, expect } from "@playwright/test";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.MEMORA_STUDIO_QA_URL ?? "http://localhost:5176";
const output = "coverage/mnk-p4-hardening";
const account = "original-studio-surface-qa";
const owner = "account-" + createHash("sha256").update("memora-studio-draft-v1:" + account).digest("hex");
const id = randomUUID();
const revision = randomUUID();
const key = `memora:studio-draft:${owner}:original:${id}`;
const route = `/design/new/${id}`;
const report = { checks: [], screenshots: [], errors: [] };

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.MEMORA_STUDIO_QA_BROWSER ?? "msedge",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: true, reducedMotion: "reduce",
  recordVideo: { dir: output, size: { width: 1000, height: 650 } } });
await context.route("**/api/**", (request) => new URL(request.request().url()).pathname === "/api/account/session"
  ? request.fulfill({ json: { state: "signed-in", account: { id: account, email: "qa@example.invalid", fullName: "QA" } } })
  : request.fulfill({ status: 403 }));
await context.addInitScript(({ owner, id, key, revision }) => {
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, JSON.stringify({ version: 1, origin: "CREATE_FROM_SCRATCH", owner, id, updatedAt: Date.now(),
    draft: { title: "Atelier surface study", profile: "", gemstone: "", material: "", brief: { prompt: "" },
      shapeSession: { attempts: [{ id: revision, designId: id, prompt: "A softly tapered band.", referenceIds: [], status: "succeeded",
        artifact: { kind: "fixture-glb", fixture: "band" } }], selectedId: revision,
      configurationCursor: { revisionId: revision, step: "gemstone" }, configurations: { [revision]: { placements: [] } } } } }));
}, { owner, id, key, revision });

const page = await context.newPage();
page.setDefaultTimeout(25_000);
page.on("pageerror", (error) => report.errors.push(error.message));
let generationWrites = 0;
page.on("request", (request) => {
  if (request.method() === "POST" && new URL(request.url()).pathname.startsWith("/api/studio/generation")) generationWrites++;
});
const journey = page.getByRole("navigation", { name: "Original design journey" });
const jump = (name) => journey.getByRole("button", { name: new RegExp(`^${name}`, "i") });
const button = (name) => page.getByRole("button", { name, exact: true });
const panel = page.locator("[data-atelier-panel-body]");
const canvas = page.locator("[data-private-atelier-canvas] canvas").first();
const dialog = page.getByRole("dialog", { name: "Keep your changes?" });
const saved = () => page.evaluate(({ key, revision }) =>
  JSON.parse(localStorage.getItem(key)).draft.shapeSession.configurations[revision], { key, revision });
const capture = async (name) => {
  const path = `${output}/${name}.png`;
  await page.screenshot({ path });
  report.screenshots.push(path);
};

try {
  await page.goto(base + route, { waitUntil: "domcontentloaded", timeout: 100_000 });
  await expect(button("Place a stone")).toBeEnabled({ timeout: 40_000 });
  await canvas.evaluate((element) => { window.qaOriginalCanvas = element; });
  for (const name of ["Emerald green", "Ruby red", "Sapphire blue", "Moissanite", "Cubic zirconia", "Round", "Oval", "Square"]) {
    await button(name).click();
    await expect(button(name)).toHaveAttribute("aria-pressed", "true");
  }
  await button("Ruby red").click();
  await button("Flush set").click();
  await jump("Ring size").click();
  await expect(dialog).toBeVisible();
  await capture("gemstone-pending-1440");
  await dialog.getByRole("button", { name: "Stay" }).click();
  expect((await saved()).settingPreference).toBeUndefined();
  await jump("Ring size").click();
  await dialog.getByRole("button", { name: "Discard changes" }).click();
  await expect(panel.getByRole("button", { name: "Size guide" })).toBeVisible();
  await jump("Gemstones").click();
  await expect(button("Prong set")).toHaveAttribute("aria-pressed", "true");
  await button("Ruby red").click();
  await button("Round").click();
  await page.getByRole("slider", { name: "Stone size" }).fill("1.2");
  await button("Flush set").click();
  await button("Place a stone").click();
  await button("Place on crown").click();
  await expect.poll(async () => (await saved()).placements[0]?.setting).toBe("flush");
  await button("Done placing").click();
  await capture("gemstone-placed-1440");
  await panel.getByRole("button", { name: /^Ruby red 1/ }).click();
  await button("Prong set").click();
  await page.getByRole("slider", { name: "Stone size" }).fill("1.6");
  await button("Apply stone changes").click();
  await expect.poll(async () => (await saved()).placements[0]?.stone.requestedSizeMm).toBe(1.6);
  expect((await saved()).placements[0].setting).toBe("prongs");
  await button("Undo gemstone change").click();
  await expect.poll(async () => (await saved()).placements[0]?.setting).toBe("flush");
  await jump("Personalization").click();
  await button("Set up Fingerprint").click();
  expect((await saved()).personalization).toBeUndefined();
  await button("Cancel").click();
  await expect(button("Set up Fingerprint")).toHaveAttribute("aria-pressed", "false");
  await button("Set up SoundWave").click();
  await button("Provide recording after deposit").click();
  await jump("Review").click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Apply changes" }).click();
  await expect.poll(async () => (await saved()).soundwaveSourcePlan).toBe("after-deposit");
  await expect(panel.getByText("Recording planned after deposit")).toBeVisible();
  await jump("Personalization").click();
  await button("Undo engraving change").click();
  await expect.poll(async () => (await saved()).soundwaveSourcePlan).toBeUndefined();
  await button("Set up Text engraving").click();
  const text = page.getByRole("textbox", { name: "Engraving text" });
  await text.fill("Thương\nmãi nhé");
  await button("Outer band").click();
  await capture("signature-text-1440");
  await button("Place engraving").click();
  await button("Find a clear spot").click();
  await expect.poll(async () => Object.values((await saved()).privateEngravingText ?? {})).toEqual(["Thương\nmãi nhé"]);
  expect((await saved()).engravingPlacements[0]).not.toHaveProperty("previewText");
  expect(await canvas.evaluate((element) => element === window.qaOriginalCanvas)).toBe(true);
  await jump("Review").click();
  await expect(panel.getByText(/Classic serif.*Thương/s)).toBeVisible();
  await capture("review-1440");
  for (const [control, mode] of [["On Hand", "hand"], ["On Model", "female"]]) {
    await button(control).click();
    await expect(page.locator(`[data-photo-view="${mode}"][data-current="true"]`)).toBeVisible({ timeout: 35_000 });
    await expect(page.getByText("Try-on omits engravings and Flush settings. Check both in 3D View.")).toBeVisible();
  }
  await button("3D View").click();
  report.checks.push("Transactional gemstone edit and Flush placement, pending Stay/Discard/Apply, service setup, deferred SoundWave Undo, private Unicode layout, Review and canvas identity");
  report.checks.push("Calibrated On Hand and On Model disclose unsupported Flush and engraving layers");

  const previewSettings = button("Preview settings");
  const lens = page.getByRole("dialog", { name: "Preview settings" });
  const configurationBeforeLens = await saved();
  const cameraBeforeLens = await canvas.getAttribute("data-geometry-camera");
  await previewSettings.click();
  await expect.poll(async () => (await lens.boundingBox())?.x ?? 0).toBeGreaterThan(500);
  await lens.getByRole("button", { name: "Clay", exact: true }).click();
  await lens.getByRole("button", { name: "Soft daylight", exact: true }).click();
  await lens.getByRole("button", { name: "Side", exact: true }).click();
  await expect.poll(() => canvas.getAttribute("data-geometry-camera")).not.toBe(cameraBeforeLens);
  await expect(lens.getByRole("button", { name: "Side", exact: true })).toHaveAttribute("aria-pressed", "true");
  await lens.getByRole("button", { name: "Perspective", exact: true }).click();
  await capture("atelier-lens-1440");
  await lens.getByRole("button", { name: "Reset preview settings" }).click();
  await expect(lens.getByRole("button", { name: "Design", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(previewSettings).toBeFocused();
  expect(generationWrites).toBe(0);
  expect(await saved()).toEqual(configurationBeforeLens);
  expect(await canvas.evaluate((element) => element === window.qaOriginalCanvas)).toBe(true);
  report.checks.push("Atelier Lens material, lighting and camera changes, reset, Escape focus return, stable canvas and unchanged saved configuration");

  for (const [width, height] of [[390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    if (width === 390) {
      await previewSettings.tap();
      await expect(lens).toBeInViewport();
      await capture("atelier-lens-390");
      await lens.getByRole("button", { name: "Done", exact: true }).tap();
    }
    await jump("Personalization").click();
    await button("Set up Text engraving").tap();
    await text.fill("Chạm vào ký ức");
    await text.scrollIntoViewIfNeeded();
    await expect(text).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await capture(`signature-text-${width}`);
    await button("Cancel").tap();
  }
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(button("Set up Text engraving")).toHaveAttribute("aria-pressed", "true");
  expect(Object.values((await saved()).privateEngravingText)).toEqual(["Thương\nmãi nhé"]);
  expect(report.errors).toEqual([]);
  report.checks.push("Reduced-motion touch layouts at 390px and 320px, no horizontal overflow, cancel and reload recovery");
} catch (error) {
  report.failure = error.stack;
  console.error(error);
  await page.screenshot({ path: `${output}/failure.png`, timeout: 2_000 }).catch(() => {});
  process.exitCode = 1;
} finally {
  await context.close();
  report.video = await page.video()?.path();
  await writeFile(`${output}/surface-results.json`, JSON.stringify(report, null, 2));
  await browser.close();
}
