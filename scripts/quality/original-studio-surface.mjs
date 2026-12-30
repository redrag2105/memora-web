import { chromium, expect } from "@playwright/test";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.MEMORA_STUDIO_QA_URL ?? "http://localhost:5176";
const providerSurface = process.env.MEMORA_STUDIO_QA_PROVIDER_SURFACE === "1";
const output = process.env.MEMORA_STUDIO_QA_OUTPUT ?? (providerSurface ? "coverage/mnk-p6-2/provider-surface"
  : process.env.MEMORA_STUDIO_QA_REDUCE_MOTION === "1" ? "coverage/mnk-p6-2/reduced" : "coverage/mnk-p6-2/normal");
const account = "original-studio-surface-qa";
const owner = "account-" + createHash("sha256").update("memora-studio-draft-v1:" + account).digest("hex");
const id = randomUUID();
const revision = randomUUID();
const alternateRevision = randomUUID();
const key = `memora:studio-draft:${owner}:original:${id}`;
const route = `/design/new/${id}`;
const report = { checks: [], screenshots: [], errors: [], simulatedErrors: [], reducedMotion: process.env.MEMORA_STUDIO_QA_REDUCE_MOTION === "1" ? "reduce" : "no-preference" };

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.MEMORA_STUDIO_QA_BROWSER ?? "msedge",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: true, reducedMotion: report.reducedMotion,
  recordVideo: { dir: output, size: { width: 1000, height: 650 } } });
await context.route("**/api/**", async (request) => {
  const url = new URL(request.request().url());
  if (url.pathname === "/api/account/session") return request.fulfill({ json: {
    state: "signed-in", account: { id: account, email: "qa@example.invalid", fullName: "QA" },
  } });
  if (providerSurface && url.pathname === `/api/studio/generation/${id}/${revision}` && url.searchParams.get("artifact") === "1") {
    const response = await context.request.get(`${base}/qa/geometry/model/band`, { timeout: 100_000 });
    return request.fulfill({ response });
  }
  return request.fulfill({ status: 403 });
});
await context.addInitScript(({ owner, id, key, revision, alternateRevision, providerSurface }) => {
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, JSON.stringify({ version: 1, origin: "CREATE_FROM_SCRATCH", owner, id, updatedAt: Date.now(),
    draft: { title: "Atelier surface study", profile: "", gemstone: "", material: "", brief: { prompt: "" },
      shapeSession: { attempts: [{ id: revision, designId: id, prompt: "A softly tapered band.", referenceIds: [], status: "succeeded",
        ...(providerSurface ? { engine: "meshy", artifact: { kind: "generated-glb", assetId: revision, version: 1, meshCount: 1 } }
          : { artifact: { kind: "fixture-glb", fixture: "band" } }) },
        { id: alternateRevision, designId: id, parentId: revision, prompt: "A sculptural crown with softly tapered shoulders.",
          referenceIds: [], status: "succeeded", artifact: { kind: "fixture-glb", fixture: "sculptural" } }], selectedId: revision,
      configurationCursor: { revisionId: revision, step: providerSurface ? "package" : "gemstone" }, configurations: { [revision]: { placements: [] } } } } }));
}, { owner, id, key, revision, alternateRevision, providerSurface });

const page = await context.newPage();
page.setDefaultTimeout(25_000);
page.setDefaultNavigationTimeout(150_000);
let artifactFailureInjected = false;
page.on("pageerror", (error) => {
  const simulated = artifactFailureInjected && error.message.includes("Could not load /qa/geometry/model/sculptural:") &&
    error.message.includes("responded with 503");
  (simulated ? report.simulatedErrors : report.errors).push(error.message);
});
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
  await page.screenshot({ path, animations: "disabled" });
  report.screenshots.push(path);
};

async function verifyProviderSurface() {
  await expect(button("Set up Text engraving")).toBeVisible({ timeout: 100_000 });
  await expect(button("On Hand")).toBeDisabled();
  await expect(button("On Model")).toBeDisabled();
  await expect(page.getByText("Try-on needs fitting calibration for this shape.")).toBeVisible();
  await button("Set up Text engraving").click();
  await expect(panel.getByText("This shape has no supported engraving preview area.")).toBeVisible();
  await expect(button("Outer band")).toHaveCount(0);
  await expect(button("Inner band")).toHaveCount(0);
  await expect(button("Side edge")).toHaveCount(0);
  await expect(panel.getByRole("slider", { name: "Engraving width" })).toHaveCount(0);
  await expect(button("Place engraving")).toHaveCount(0);
  await capture("provider-surface-1440");
  await button("Cancel edits").click();
  await button("Set up Fingerprint").click();
  await button("Save service preference").click();
  await expect(button("Set up Fingerprint")).toHaveAttribute("data-selected");
  expect((await saved()).engravingPlacements).toBeUndefined();
  expect(generationWrites).toBe(0);
  expect(report.errors).toEqual([]);
  report.checks.push("Uncalibrated provider route with intercepted fixture GLB suppresses unsupported placement and fitted previews while allowing a service preference");
}

async function verifyStudio() {
  await expect(button("Place a stone")).toBeEnabled({ timeout: 100_000 });
  await expect(page.locator("[data-storefront-navbar], [data-storefront-footer]")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Studio entry" })).toHaveCount(1);
  await canvas.evaluate((element) => { window.qaOriginalCanvas = element; });
  await button("Ruby red").click();
  await button("Sapphire blue").click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(button("Ruby red")).toHaveAttribute("aria-pressed", "true");
  await button("Flush set").click();
  await jump("Ring size").click();
  await expect(dialog).toBeVisible();
  await capture("gemstone-pending-1440");
  const priorDraft = await page.evaluate((key) => {
    const saved = localStorage.getItem(key);
    const concurrent = JSON.parse(saved);
    concurrent.draft.title = "Fixture concurrent edit";
    localStorage.setItem(key, JSON.stringify(concurrent));
    return saved;
  }, key);
  await dialog.getByRole("button", { name: "Apply changes" }).click();
  await expect(dialog.getByRole("alert")).toContainText("could not be saved");
  await expect(dialog).toBeVisible();
  await page.evaluate(({ key, priorDraft }) => localStorage.setItem(key, priorDraft), { key, priorDraft });
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  expect((await saved()).settingPreference).toBeUndefined();
  await jump("Ring size").click();
  await dialog.getByRole("button", { name: "Discard changes" }).click();
  await expect(panel.getByRole("button", { name: "Size guide" })).toBeVisible();
  const sizeField = panel.getByRole("textbox", { name: "Enter size" });
  await sizeField.fill("12,0");
  await expect(panel.getByText(/Typed size is unsaved/)).toBeVisible();
  await expect(panel.getByRole("button", { name: "Size 12", exact: true })).toHaveAttribute("aria-pressed", "false");
  await button("Increase size").click();
  await expect.poll(async () => (await saved()).size).toBe("13");
  await sizeField.fill("99");
  await jump("Review").click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Apply changes" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(dialog).toBeHidden();
  await sizeField.click();
  await sizeField.press("Enter");
  await expect(panel.getByRole("alert")).toContainText("Enter a size shown");
  await sizeField.press("Escape");
  await expect(sizeField).toHaveValue("13");
  await sizeField.fill("12");
  await jump("Material").click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Apply changes" }).click();
  await expect.poll(async () => (await saved()).size).toBe("12");
  await jump("Gemstones").click();
  await expect(button("Prong set")).toHaveAttribute("aria-pressed", "true");
  await button("Ruby red").click();
  await button("Round").click();
  await page.getByRole("slider", { name: "Stone size" }).fill("1.2");
  await button("Flush set").click();
  await button("Place a stone").click();
  await expect(button("Return to gemstone choices")).toBeVisible();
  await button("Adjust viewing angle").click();
  await expect(button("Place on crown")).toBeDisabled();
  await button("Resume placement").click();
  const stageBounds = await canvas.boundingBox();
  const touchSession = await context.newCDPSession(page);
  await touchSession.send("Input.dispatchTouchEvent", { type: "touchStart",
    touchPoints: [{ x: stageBounds.x + stageBounds.width / 2, y: stageBounds.y + stageBounds.height / 2 }] });
  await touchSession.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await touchSession.detach();
  expect((await saved()).placements).toHaveLength(0);
  await button("Place on crown").click();
  await expect.poll(async () => (await saved()).placements[0]?.setting).toBe("flush");
  await button("Done placing").click();
  await capture("gemstone-placed-1440");
  await panel.getByRole("button", { name: /^Ruby red 1/ }).click();
  await button("Prong set").click();
  await page.getByRole("slider", { name: "Stone size" }).fill("1.6");
  await button("Move stone").click();
  await button("Cancel placement").click();
  await expect(button("Prong set")).toHaveAttribute("aria-pressed", "true");
  expect((await saved()).placements[0].setting).toBe("flush");
  await button("Apply stone changes").click();
  await expect.poll(async () => (await saved()).placements[0]?.stone.requestedSizeMm).toBe(1.6);
  expect((await saved()).placements[0].setting).toBe("prongs");
  await button("Undo gemstone change").click();
  await expect.poll(async () => (await saved()).placements[0]?.setting).toBe("flush");
  await jump("Personalization").click();
  await expect.poll(() => panel.locator("[data-signature-service] img").evaluateAll((images) =>
    images.filter((image) => image.complete && image.naturalWidth > 0).length)).toBe(3);
  await capture("signature-overview-1440");
  await button("Set up Fingerprint").click();
  await expect(panel.getByRole("heading", { name: "Your fingerprint." })).toBeFocused();
  await capture("fingerprint-1440");
  expect((await saved()).personalization).toBeUndefined();
  await button("Cancel edits").click();
  await expect(button("Set up Fingerprint")).not.toHaveAttribute("data-selected");
  await button("Set up SoundWave").click();
  await capture("soundwave-1440");
  await button("Save service preference").click();
  await expect(button("Set up SoundWave")).toContainText("Recording plan pending");
  expect((await saved()).soundwaveSourcePlan).toBeUndefined();
  await button("Recording timing").click();
  await expect(page.getByRole("radio", { name: "Decide later" })).toBeChecked();
  await page.getByRole("radio", { name: "Provide recording after deposit" }).check();
  await capture("soundwave-recording-plan-1440");
  await jump("Review").click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Apply changes" }).click();
  await expect.poll(async () => (await saved()).soundwaveSourcePlan).toBe("after-deposit");
  await expect(button("Save design draft")).toBeVisible();
  await expect(panel.getByText(/Recording after deposit/)).toBeVisible();
  await jump("Personalization").click();
  await button("Undo engraving change").click();
  await expect.poll(async () => (await saved()).soundwaveSourcePlan).toBeUndefined();
  await button("Set up SoundWave").click();
  await button("Remove service").click();
  await button("Set up Text engraving").click();
  const text = page.getByRole("textbox", { name: "Engraving text" });
  await text.fill("💕");
  await expect(panel.getByText(/Use supported Latin letters/)).toBeVisible();
  await expect(button("Place engraving")).toBeDisabled();
  await text.fill("ấ".repeat(19));
  await expect(panel.getByText("19 / 18 characters")).toBeVisible();
  await expect(button("Place engraving")).toBeDisabled();
  await text.fill("Thương\nmãi nhé".normalize("NFD"));
  await expect(panel.getByText("Full lettering preview")).toBeVisible();
  await button("Outer band").click();
  await capture("signature-text-1440");
  await button("Place engraving").click();
  await button("Adjust viewing angle").click();
  await expect(button("Place in a clear spot")).toBeDisabled();
  await button("Resume placement").click();
  await button("Adjust viewing angle").click();
  await button("Resume placement").click();
  await button("Place in a clear spot").evaluate((element) => { element.click(); element.click(); });
  await expect.poll(async () => Object.values((await saved()).privateEngravingText ?? {})).toEqual(["Thương\nmãi nhé"]);
  expect((await saved()).engravingPlacements[0]).not.toHaveProperty("previewText");
  await expect(button("Edit Text engraving")).toBeFocused();
  for (const service of ["Fingerprint", "SoundWave"]) {
    await button(`Set up ${service}`).focus();
    await page.keyboard.press("Enter");
    await button("Save service preference").click();
    await expect(button(`Set up ${service}`)).toBeFocused();
  }
  const allServices = ["TEXT", "FINGERPRINT", "SOUNDWAVE"];
  await expect.poll(async () => (await saved()).personalization).toEqual(allServices);
  await button("Recording timing").click();
  await page.getByRole("radio", { name: "Provide recording after deposit" }).check();
  await button("Save recording plan").click();
  expect((await saved()).soundwaveSourcePlan).toBe("after-deposit");
  await capture("signature-multiple-1440");
  const firstMark = (await saved()).engravingPlacements[0];
  await button("Edit Text engraving").click();
  await expect(text).toHaveValue("Thương\nmãi nhé");
  expect((await saved()).engravingPlacements).toEqual([firstMark]);
  await button("Add another engraving").click();
  await expect(text).toHaveValue("");
  await text.fill("Mãi mãi");
  await button("Inner band").click();
  await button("Place engraving").click();
  await button("Place in a clear spot").click();
  await expect.poll(async () => (await saved()).engravingPlacements).toHaveLength(2);
  await button("Manage Text engraving").click();
  const markList = panel.getByRole("region", { name: "Text engraving layouts" });
  await expect(markList.getByRole("listitem")).toHaveCount(2);
  await capture("signature-mark-management-1440");
  await markList.getByRole("button", { name: /Inner band/ }).click();
  await expect(text).toHaveValue("Mãi mãi");
  const secondMark = (await saved()).engravingPlacements[1];
  await button("Modern sans").click();
  await button("Outer band").click();
  await button("Move engraving").click();
  await button("Cancel placement").click();
  expect((await saved()).engravingPlacements[1]).toEqual(secondMark);
  await expect(button("Modern sans")).toHaveAttribute("aria-pressed", "true");
  await button("Move engraving").click();
  await button("Place in a clear spot").click();
  await expect.poll(async () => (await saved()).engravingPlacements[1]?.side).toBe("outer");
  expect((await saved()).engravingPlacements[1].id).toBe(secondMark.id);
  expect((await saved()).engravingPlacements[1].fontId).toBe("sans");
  const movedMarks = (await saved()).engravingPlacements;
  await markList.getByRole("button", { name: /Mãi mãi/ }).click();
  await text.fill("Chờ em");
  const staleMarkDraft = await page.evaluate((key) => {
    const stored = localStorage.getItem(key);
    const changed = JSON.parse(stored);
    changed.draft.title = "A newer fixture draft";
    localStorage.setItem(key, JSON.stringify(changed));
    return stored;
  }, key);
  await button("Apply mark changes").click();
  await expect(panel.getByText(/This edit could not be saved/)).toBeVisible();
  expect((await saved()).engravingPlacements).toEqual(movedMarks);
  await page.evaluate(({ key, staleMarkDraft }) => localStorage.setItem(key, staleMarkDraft), { key, staleMarkDraft });
  await button("Cancel edits").click();
  await markList.getByRole("button", { name: "Remove service", exact: true }).click();
  const removeTextService = page.getByRole("dialog", { name: "Remove Text engraving?" });
  await expect(removeTextService).toContainText("2 active layouts");
  await removeTextService.getByRole("button", { name: "Remove service and layouts" }).click();
  await expect.poll(async () => (await saved()).engravingPlacements).toEqual([]);
  await button("Set up Text engraving").click();
  await expect(text).toHaveValue("");
  await text.fill("Một lời hẹn");
  await button("Place engraving").click();
  await button("Place in a clear spot").click();
  await expect.poll(async () => (await saved()).engravingPlacements).toHaveLength(1);
  expect(movedMarks.map(({ id }) => id)).not.toContain((await saved()).engravingPlacements[0].id);
  await button("Undo engraving change").click();
  await button("Undo engraving change").click();
  await expect.poll(async () => (await saved()).engravingPlacements).toEqual(movedMarks);
  await button("Manage Text engraving").click();
  await markList.getByRole("button", { name: /Mãi mãi/ }).click();
  await button("Remove engraving").click();
  expect((await saved()).engravingPlacements).toEqual([firstMark]);
  await button("Edit Text engraving").click();
  await button("Remove engraving").click();
  expect((await saved()).engravingPlacements).toEqual([]);
  expect((await saved()).personalization).toEqual(allServices);
  await button("Undo engraving change").click();
  await expect(button("Edit Text engraving")).toBeVisible();
  expect((await saved()).engravingPlacements).toEqual([firstMark]);
  await button("No engraving").click();
  await capture("signature-remove-confirmation-1440");
  await page.getByRole("dialog", { name: "Continue without engraving?" }).getByRole("button", { name: "Use no engraving" }).click();
  await expect.poll(async () => (await saved()).personalization).toEqual([]);
  await button("Undo engraving change").click();
  await expect.poll(async () => (await saved()).personalization).toEqual(allServices);
  expect(await canvas.evaluate((element) => element === window.qaOriginalCanvas)).toBe(true);
  await jump("Review").click();
  await expect(panel.getByText(/Classic serif.*Thương/s)).toBeVisible();
  await capture("review-1440");
  await button("Save design draft").click();
  await expect(panel.getByText("Concept saved on this device.")).toBeVisible();
  expect((await saved()).engravingPlacements).toEqual([firstMark]);
  for (const [control, mode] of [["On Hand", "hand"], ["On Model", "female"]]) {
    await button(control).click();
    await expect(page.locator(`[data-photo-view="${mode}"][data-current="true"]`)).toBeVisible({ timeout: 35_000 });
    await expect(page.getByText("Try-on omits engravings and Flush settings. Check both in 3D View.")).toBeVisible();
  }
  await button("3D View").click();
  await jump("Material").click();
  report.checks.push("Transactional gemstone and text edits, NFC, multiple services and layouts, cancel and move, stale-head safety, service removal and re-entry, focus and exact Undo");
  report.checks.push("Calibrated On Hand and On Model disclose unsupported Flush and engraving layers");

  const previewSettings = button("Preview settings");
  const lens = page.getByRole("dialog", { name: "Preview settings" });
  const configurationBeforeLens = await saved();
  const cameraBeforeLens = await canvas.getAttribute("data-geometry-camera");
  await previewSettings.click();
  await expect.poll(async () => (await lens.boundingBox())?.x ?? 0).toBeGreaterThan(500);
  await lens.getByRole("button", { name: "Form study", exact: true }).click();
  await expect(lens.getByText(/This shape view hides gemstones and engravings/)).toBeVisible();
  await lens.getByRole("button", { name: "Soft daylight", exact: true }).click();
  await lens.getByRole("button", { name: "Side", exact: true }).click();
  await expect.poll(() => canvas.getAttribute("data-geometry-camera")).not.toBe(cameraBeforeLens);
  await expect(lens.getByRole("button", { name: "Side", exact: true })).toHaveAttribute("aria-pressed", "true");
  await lens.getByRole("button", { name: "Perspective", exact: true }).click();
  await capture("atelier-lens-1440");
  await page.keyboard.press("Escape");
  await expect(previewSettings).toBeFocused();
  await jump("Review").click();
  await previewSettings.click();
  await expect(lens.getByRole("button", { name: "My design", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  expect(generationWrites).toBe(0);
  expect(await saved()).toEqual(configurationBeforeLens);
  expect(await canvas.evaluate((element) => element === window.qaOriginalCanvas)).toBe(true);
  report.checks.push("Atelier Lens material, lighting and camera changes, reset, Escape focus return, stable canvas and unchanged saved configuration");

  for (const [width, height] of [[1920, 1080], [1536, 864], [1366, 768], [1280, 720], [1024, 768], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    await jump("Material").click();
    await jump("Ring size").click();
    await jump("Review").click();
    await expect(panel.getByText(/Classic serif.*Thương/s)).toBeVisible();
    expect(await canvas.evaluate((element) => element === window.qaOriginalCanvas)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const layout = await panel.evaluate((body) => {
      const footer = body.parentElement.lastElementChild.getBoundingClientRect();
      return { contentFits: body.scrollWidth <= body.clientWidth + 1,
        footerInViewport: footer.bottom <= window.innerHeight + 1,
        footerBelowBody: footer.top >= body.getBoundingClientRect().bottom - 1 };
    });
    expect(layout).toEqual({ contentFits: true, footerInViewport: true, footerBelowBody: true });
    await capture(`design-dossier-${width}`);
  }
  report.checks.push("Rapid ruler switching and stable canvas across tablet and desktop sizes");

  for (const [width, height] of [[390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    if (width === 390) {
      await previewSettings.tap();
      await expect(lens).toBeInViewport();
      await capture("atelier-lens-390");
      await lens.getByRole("button", { name: "Done", exact: true }).tap();
    }
    await jump("Personalization").click();
    await button("Edit Text engraving").tap();
    const mobileInscription = width === 320 ? "ÁẤBỀĐÊG\nHẰỨJKLMNPQ" : "Chạm vào ký ức";
    await text.fill(mobileInscription);
    await expect(panel.getByText("Full lettering preview")).toBeVisible();
    const proof = panel.locator("figure").filter({ hasText: "Full lettering preview" }).locator("p");
    expect(await proof.textContent()).toBe(mobileInscription);
    expect(await proof.evaluate((element) => element.scrollHeight <= element.clientHeight + 1)).toBe(true);
    const specimenHeights = await panel.getByRole("group", { name: "Lettering" }).getByRole("button").evaluateAll((cards) =>
      cards.map((card) => card.getBoundingClientRect().height));
    expect(specimenHeights[0]).toBe(specimenHeights[1]);
    await text.scrollIntoViewIfNeeded();
    await expect(text).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await capture(`signature-text-${width}`);
    await button("Cancel edits").tap();
  }
  await page.reload({ waitUntil: "commit" });
  await expect(button("Edit Text engraving")).toHaveAttribute("data-selected", "true", { timeout: 70_000 });
  expect(Object.values((await saved()).privateEngravingText)).toContain("Thương\nmãi nhé");
  report.checks.push("Touch layouts at 390px and 320px, no horizontal overflow, cancel and reload recovery");

  await page.setViewportSize({ width: 1440, height: 900 });
  await button("Compare revisions").click();
  const comparison = page.getByRole("group", { name: "Compare revisions A and B" });
  await expect(comparison).toBeVisible();
  const sculpturalAsset = "**/qa/geometry/model/sculptural";
  const failArtifact = (request) => {
    artifactFailureInjected = true;
    return request.fulfill({ status: 503 });
  };
  await page.route(sculpturalAsset, failArtifact);
  await comparison.getByRole("button", { name: /Revision 2/ }).click();
  await expect(button("Load this model again")).toBeVisible({ timeout: 30_000 });
  await capture("artifact-recovery-1440");
  await page.unroute(sculpturalAsset, failArtifact);
  await button("Load this model again").click();
  await expect(button("Use this shape")).toBeEnabled({ timeout: 45_000 });
  await button("Return to selected shape").click();
  await expect(button("Continue configuration")).toBeVisible();
  expect((await saved()).engravingPlacements).toEqual([firstMark]);
  report.checks.push("Compare revisions, retry existing artifact after failure, return to the selected design with no generation write");

  await page.evaluate(({ key, revision, owner }) => {
    const entry = JSON.parse(localStorage.getItem(key));
    const config = entry.draft.shapeSession.configurations[revision];
    config.personalization = ["SOUNDWAVE"];
    config.engravingPlacements = [{ ...config.engravingPlacements[0], service: "SOUNDWAVE",
      artwork: { kind: "source-preview", ref: "opaque-qa-preview", version: "v1", ownerScope: owner,
        source: { ref: "opaque-qa-source", version: "v1" } } }];
    delete config.soundwaveSourcePlan;
    entry.draft.shapeSession.configurationCursor = { revisionId: revision, step: "package" };
    localStorage.setItem(key, JSON.stringify(entry));
  }, { key, revision, owner });
  await page.goto(`${base}${route}?qa=protected-source`, { waitUntil: "commit" });
  await expect(button("Source details SoundWave")).toBeVisible({ timeout: 70_000 });
  await button("Source details SoundWave").click();
  await expect(panel.getByRole("region", { name: "Protected engraving details" })).toBeVisible();
  await expect(button("Remove engraving")).toHaveCount(0);
  await capture("signature-protected-1440");
  await button("Remove service").click();
  await page.getByRole("dialog", { name: "Remove SoundWave?" }).getByRole("button", { name: "Remove service and layouts" }).click();
  expect((await saved()).engravingPlacements[0].artwork.kind).toBe("source-preview");
  expect((await saved()).personalization).toEqual([]);
  await button("Set up SoundWave").click();
  await button("Save service preference").click();
  await expect(button("Set up SoundWave")).toContainText("Layout open");
  await expect(button("Source details SoundWave")).toHaveCount(0);
  await button("Undo engraving change").click();
  await button("Undo engraving change").click();
  await expect(button("Source details SoundWave")).toBeVisible();
  report.checks.push("Protected source opens read-only, deactivation preserves the historical mark, and Undo restores the service");

  await page.goto(`${base}/design/new/${randomUUID()}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "What do you imagine?" })).toBeVisible({ timeout: 30_000 });
  await expect(canvas).toHaveCount(0);
  await capture("creative-space-1440");
  await page.locator("#atelier-prompt").fill("Nhẫn cá koi quấn quanh, vàng hồng và ngọc lục bảo");
  await button("Send").click();
  await expect(page.getByRole("button", { name: "View design brief" })).toBeVisible();
  await page.getByRole("button", { name: "Review shape description" }).click();
  await expect(page.getByRole("textbox", { name: "Shape description" })).toHaveValue(/wraparound/);
  await expect(page.getByRole("textbox", { name: "Shape description" })).not.toHaveValue(/emerald|rose gold/i);
  await expect(page.getByText(/Your 3D model will show the ring’s shape/)).toBeVisible();
  await expect(canvas).toHaveCount(0);
  await capture("shape-prompt-review-1440");
  await page.goBack({ waitUntil: "commit" });
  await expect(button("Source details SoundWave")).toBeVisible({ timeout: 45_000 });
  await expect(page.locator("[data-storefront-navbar], [data-storefront-footer]")).toHaveCount(0);
  await page.goForward({ waitUntil: "commit" });
  await expect(page.getByRole("textbox", { name: "Shape description" })).toBeVisible({ timeout: 45_000 });
  expect(generationWrites).toBe(0);
  expect(report.errors).toEqual([]);
  report.checks.push("Fresh Original creative entry, Vietnamese shape prompt review, deferred configuration, Back/Forward recovery and no provider write before confirmation");
}

try {
  await page.goto(base + route, { waitUntil: "commit" });
  if (providerSurface) await verifyProviderSurface();
  else await verifyStudio();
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
