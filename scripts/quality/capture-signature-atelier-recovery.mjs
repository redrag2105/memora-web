import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";

const [base = "http://localhost:5176", output = "coverage/signature-atelier-p3r/edge"] = process.argv.slice(2);
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const fixture = process.env.P3R_FIXTURE ?? "band";
assert(["band", "sculptural"].includes(fixture));
await mkdir(output, { recursive: true });

function syntheticAudio(secondRecording = false) {
  const samples = 32_000;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16_000, 28); wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(samples * 2, 40);
  const modulation = secondRecording ? .0006 : .003;
  for (let i = 0; i < samples; i++) {
    wav.writeInt16LE(Math.round(Math.sin(i * .19) * (5000 + 4800 * Math.sin(i * modulation))), 44 + i * 2);
  }
  return wav;
}
const audio = syntheticAudio();
const microphone = join(output, "synthetic-audio.wav");
await writeFile(microphone, audio);
const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader",
  "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const sizes = [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [1024, 768], [768, 1024], [390, 844], [360, 800]];
const report = [];
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 72"><path d="M30 40 Q120 0 160 36 T290 40" fill="none" stroke="#281e1a" stroke-width="5"/></svg>';

async function verify(width, height) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width <= 768,
    permissions: ["microphone"], reducedMotion: width === 360 ? "reduce" : "no-preference",
    ...(width === 1440 && { recordVideo: { dir: output, size: { width, height } } }) });
  const id = randomUUID(), revision = randomUUID(), accountId = randomUUID();
  const owner = "account-" + createHash("sha256").update("memora-studio-draft-v1:" + accountId).digest("hex");
  const key = `memora:studio-draft:${owner}:original:${id}`;
  const test = { width, height, fixture, passed: false, steps: [], pictures: [] };
  report.push(test);
  await context.route("**/api/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/account/session") return route.fulfill({ json: { state: "signed-in",
      account: { id: accountId, email: "studio@example.invalid", fullName: "QA Studio" } } });
    if (url.pathname.includes("/engraving-examples/")) {
      const fallback = url.pathname.endsWith("fingerprint") ? ["NATURAL", "CIRCLE"] : ["CLASSIC", "OSCILLOSCOPE", "HAIRLINE"];
      return route.fulfill({ json: url.searchParams.get("view") === "styles"
        ? { defaultCode: fallback[0], options: fallback.map((code) => ({ code, name: code })) }
        : { sampleSvg: svg } });
    }
    return route.fulfill({ status: 404, json: { error: "No response configured for this local test." } });
  });
  await context.addInitScript(({ key, owner, id, revision, fixture }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 1, origin: "CREATE_FROM_SCRATCH", owner, id,
      updatedAt: Date.now(), draft: { title: "Dấu Ấn Nguyễn Hoàng Ánh", profile: "", gemstone: "", material: "", brief: { prompt: "" },
        shapeSession: { selectedId: revision, configurationCursor: { revisionId: revision, step: "package" },
          attempts: [{ id: revision, designId: id, prompt: "A rounded band.", referenceIds: [], status: "succeeded",
            artifact: { kind: "fixture-glb", fixture } }], configurations: { [revision]: { placements: [], size: "12" } } } },
    }));
  }, { key, owner, id, revision, fixture });
  const page = await context.newPage();
  page.setDefaultTimeout(25_000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const shot = async (name) => {
    const picture = `${width}-${name}.png`;
    await page.screenshot({ path: join(output, picture), animations: "disabled" });
    test.pictures.push(picture);
  };
  const stored = () => page.evaluate(({ key, revision }) =>
    JSON.parse(localStorage.getItem(key)).draft.shapeSession.configurations[revision], { key, revision });
  const checkbox = (name) => page.getByRole("checkbox", { name, exact: true });
  async function toggle(name) {
    await checkbox(name).focus();
    await page.keyboard.press("Space");
  }
  async function choose(label, option) {
    await page.getByRole("combobox", { name: label }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  }
  async function place(area) {
    await button(area).click();
    await page.getByRole("slider", { name: "Engraving width" }).fill("1.2");
    await button("Position on ring").click();
    await expect(page.getByRole("slider", { name: "Engraving width" })).toBeVisible();
    await button("Find a clear spot").focus();
    await page.keyboard.press("Enter");
    await expect(button("Apply engraving")).toBeEnabled();
  }
  try {
    await page.goto(`${base}/design/new/${id}`, { waitUntil: "domcontentloaded", timeout: 150_000 });
    await expect(checkbox("No engraving")).toBeVisible({ timeout: 90_000 });
    await toggle("No engraving");
    await shot("overview");
    if (process.env.P3R_SELECTION === "1") {
      const labels = { TEXT: "Text engraving", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" };
      const combinations = [[], ["TEXT"], ["TEXT", "FINGERPRINT"], ["FINGERPRINT"], ["FINGERPRINT", "SOUNDWAVE"],
        ["TEXT", "FINGERPRINT", "SOUNDWAVE"], ["TEXT", "SOUNDWAVE"], ["SOUNDWAVE"], []];
      let previous = [];
      for (const combination of combinations) {
        for (const [service, label] of Object.entries(labels)) {
          if (combination.includes(service) !== previous.includes(service)) await toggle(label);
          await expect(checkbox(label)).toBeChecked({ checked: combination.includes(service) });
          await expect(button(`Set up ${label}`)).toHaveCount(combination.includes(service) ? 1 : 0);
        }
        await expect.poll(async () => [...((await stored()).personalization ?? [])].sort()).toEqual([...combination].sort());
        const memory = page.getByRole("heading", { name: "A memory to keep." });
        await expect(memory).toHaveCount(combination.some((service) => service !== "TEXT") ? 1 : 0);
        if (combination.length) await shot(`selection-${combination.join("-").toLowerCase()}`);
        previous = combination;
      }
      test.steps.push("All eight service combinations, persisted selection, separate setup and memory eligibility");
    }
    await toggle("SoundWave");
    await button("Set up SoundWave").click();
    await expect(page.getByText("3D View", { exact: true })).toBeHidden();
    await page.getByRole("radio", { name: "Add audio now" }).check();
    await shot("before-audio");
    await page.getByLabel("Upload audio").setInputFiles({ name: "fixture.wav", mimeType: "audio/wav", buffer: audio });
    const waveform = page.getByRole("img", { name: "Engraving preview of your recording" });
    await expect(waveform).toBeVisible();
    const originalPath = await waveform.locator("path").last().getAttribute("d");
    await choose("Waveform style", "Continuous wave");
    await expect(waveform.locator("path").last()).not.toHaveAttribute("d", originalPath);
    await expect(page.getByLabel("Play your local recording")).toHaveAttribute("src", /^blob:/);
    if (process.env.P3R_PLAYBACK === "1") {
      const player = page.getByLabel("Play your local recording");
      await player.evaluate((element) => element.play());
      await expect.poll(() => player.evaluate((element) => element.currentTime)).toBeGreaterThan(0);
      await player.evaluate((element) => element.pause());
      test.steps.push("Decoded audio plays and advances before pause.");
    }
    await shot("after-audio");
    await place("Outer band");
    assert.equal((await stored()).engravingPlacements?.length ?? 0, 0);
    if (process.env.P3R_RECOVERY === "1") {
      const canvas = page.locator("canvas").first();
      const clickOptions = { position: { x: 8, y: 8 } };
      if (width <= 768) await canvas.tap(clickOptions);
      else await canvas.click(clickOptions);
      await expect(page.getByText("Tap a visible part of the ring.").first()).toBeVisible();
      await expect(button("Apply engraving")).toBeDisabled();
      await shot("invalid-placement");
      if (process.env.P3R_TOUCH === "1" && width <= 768) {
        const box = await canvas.boundingBox();
        assert(box);
        const hint = page.getByText("Select this position to preview the engraving.", { exact: true });
        const points = [[.71, .52], [.72, .52], [.73, .5], [.7, .58], [.67, .62], [.32, .5], [.33, .34], [.56, .3]];
        for (const [horizontal, vertical] of points) {
          const x = box.x + box.width * horizontal;
          const y = box.y + box.height * vertical;
          await page.mouse.move(x, y);
          const found = await hint.waitFor({ timeout: 850 }).then(() => true, () => false);
          if (!found) continue;
          await page.touchscreen.tap(x, y);
          break;
        }
      } else await button("Find a clear spot").click();
      await expect(button("Apply engraving")).toBeEnabled();
      test.steps.push("Canvas miss blocks Apply. A new candidate recovers without restarting.");
    }
    await shot("waveform-position");
    await page.getByRole("slider", { name: "Engraving width" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(button("Apply engraving")).toBeEnabled();
    if (process.env.P3R_SAVE_RETRY === "1") {
      await page.evaluate((draftKey) => {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (name === draftKey) {
            Storage.prototype.setItem = write;
            throw new DOMException("Controlled storage failure", "QuotaExceededError");
          }
          return write.call(this, name, value);
        };
      }, key);
      await button("Apply engraving").click();
      await expect(page.getByText(/This edit could not be saved/).first()).toBeVisible();
      assert.equal((await stored()).engravingPlacements?.length ?? 0, 0);
      await expect(button("Apply engraving")).toBeEnabled();
      await shot("save-retry");
      test.steps.push("Failed local write preserved the candidate and offered Retry through Apply.");
    }
    await button("Apply engraving").click();
    await expect.poll(async () => (await stored()).engravingPlacements?.[0]?.artwork.ref).toBe("local-waveform");
    test.steps.push("Audio upload, style, private playback URL, candidate, resize and explicit Apply");

    await expect(page.getByText("3D View", { exact: true })).toBeVisible();
    await toggle("Fingerprint");
    await button("Set up Fingerprint").click();
    await choose("Fingerprint style", "Circle");
    await choose("Hand preference", "Left");
    await choose("Finger preference", "Index");
    await shot("fingerprint");
    await place("Outer band");
    await button("Apply engraving").click();
    await expect.poll(async () => (await stored()).engravingPlacements?.find(({ service }) => service === "FINGERPRINT")?.fingerprintPreference)
      .toEqual({ hand: "left", finger: "index" });
    await toggle("Text engraving");
    await button("Set up Text engraving").click();
    await page.getByRole("textbox", { name: "Engraving text" }).fill("Dấu ấn");
    await button("Modern sans").click();
    await shot("text");
    await place("Inner band");
    await button("Apply engraving").click();
    await expect.poll(async () => (await stored()).engravingPlacements?.length).toBe(3);
    await shot("multiple-engravings");
    const before = await stored();
    await button("Edit Text engraving").click();
    await expect(page.getByRole("textbox", { name: "Engraving text" })).toHaveValue("Dấu ấn");
    await page.getByRole("textbox", { name: "Engraving text" }).fill("Thương");
    await button("Cancel edits").click();
    assert.deepEqual(await stored(), before);
    test.steps.push("Independent SoundWave, Fingerprint and Vietnamese Text layouts. Cancel preserves saved layouts.");

    if (process.env.P3R_SOURCE_SWITCH === "1") {
      const unaffectedLayouts = (configuration) => configuration.engravingPlacements.filter(({ service }) => service !== "SOUNDWAVE");
      await button("Edit SoundWave").click();
      const oldPath = await waveform.locator("path").last().getAttribute("d");
      await page.getByLabel("Replace audio").setInputFiles({ name: "replacement.wav", mimeType: "audio/wav", buffer: syntheticAudio(true) });
      await expect(waveform.locator("path").last()).not.toHaveAttribute("d", oldPath);
      await place("Outer band");
      await button("Apply engraving").click();
      await expect(button("Edit SoundWave")).toBeVisible();
      assert.deepEqual(unaffectedLayouts(await stored()), unaffectedLayouts(before));

      await button("Edit SoundWave").click();
      await page.getByRole("radio", { name: "Provide audio after first deposit" }).check();
      await place("Outer band");
      await button("Apply engraving").click();
      await expect.poll(async () => (await stored()).soundwaveSourcePlan).toBe("after-deposit");
      assert.deepEqual(unaffectedLayouts(await stored()), unaffectedLayouts(before));
      test.steps.push("Replace audio and switch to after-deposit without changing Text or Fingerprint.");
    }

    if (width === 1440) {
      const beforeRemove = await stored();
      await button("Edit Text engraving").click();
      await button("Remove engraving").click();
      await expect.poll(async () => (await stored()).engravingPlacements?.length).toBe(2);
      await button("Undo engraving change").click();
      await expect.poll(async () => (await stored()).engravingPlacements).toEqual(beforeRemove.engravingPlacements);
      test.steps.push("Text layout removal and Undo");
      if (process.env.P3R_RECORDING === "1") {
        await button("Edit SoundWave").click();
        await page.getByRole("radio", { name: "Add audio now" }).check();
        await button("Record audio").click();
        await expect(button("Pause recording")).toBeVisible({ timeout: 12_000 });
        await expect.poll(async () => Number.parseInt(await page.getByLabel("Seconds recorded").textContent(), 10)).toBeGreaterThanOrEqual(4);
        await button("Pause recording").click();
        await button("Resume recording").click();
        await button("Stop recording").click();
        await expect(page.getByRole("img", { name: "Engraving preview of your recording" })).toBeVisible();
        await expect(page.getByLabel("Play your local recording")).toHaveAttribute("src", /^blob:/);
        await button("Cancel edits").click();
        assert.deepEqual(await stored(), beforeRemove);
        test.steps.push("Simulated microphone, pause, resume and cancel");
      }
    }
    await expect(page.getByRole("heading", { name: "A memory to keep." })).toBeVisible();
    await shot("memory-invitation");
    await toggle("Add Digital Memory & WebAR");
    await shot("memory-timing");
    if (process.env.P3R_KEEPSAKE === "1") {
      await page.getByRole("button", { name: /^Design after first deposit/ }).click();
      await expect(page.getByText("Design later · Preference saved on this device")).toBeVisible();
    }
    await page.getByRole("button", { name: /^Design now/ }).click();
    const keepsake = page.getByRole("dialog", { name: "The Keepsake Atelier" });
    await expect(keepsake).toBeVisible();
    await shot("keepsake");
    if (width === 1440) {
      await keepsake.getByRole("button", { name: "Use in device draft" }).click();
      if (process.env.P3R_KEEPSAKE === "1") await keepsake.getByRole("textbox", { name: /^Title/ }).fill("Một lá thư riêng");
      await keepsake.getByRole("button", { name: "Choose an envelope" }).click();
      await keepsake.getByRole("button", { name: "Sage Ripple", exact: true }).click();
      await shot("keepsake-envelope");
      await keepsake.getByRole("button", { name: "Preview opening" }).click();
      await keepsake.getByRole("button", { name: "Open the letter" }).click();
      await expect(keepsake.locator("[data-keepsake-phase]")).toHaveAttribute("data-keepsake-phase", "revealed");
      await shot("keepsake-open");
      await keepsake.getByRole("button", { name: "Save & return", exact: true }).click();
    } else await page.keyboard.press("Escape");
    await expect(keepsake).toBeHidden();
    if (process.env.P3R_KEEPSAKE === "1" && width === 1440) {
      await expect(button("Continue designing")).toBeVisible();
      await button("Edit Fingerprint").click();
      await button("Remove service").click();
      await expect(button("Continue designing")).toBeVisible();
      await button("Edit SoundWave").click();
      await button("Remove service").click();
      await expect(page.getByRole("heading", { name: "A memory to keep." })).toBeHidden();
      await button("Undo engraving change").click();
      await button("Continue designing").click();
      await keepsake.getByRole("navigation", { name: "Memory design progress" })
        .getByRole("button", { name: /Personalize/ }).click();
      await expect(keepsake.getByRole("textbox", { name: /^Title/ })).toHaveValue("Một lá thư riêng");
      await page.keyboard.press("Escape");
      await expect(keepsake).toBeHidden();
      test.steps.push("Device-only deferred preference and Keepsake draft survived eligibility changes.");
    }
    await button("Review design").click();
    await expect(page.getByText(/Dấu ấn/).last()).toBeVisible();
    await shot("review");
    test.steps.push("Keepsake invitation, entry, return and persisted Review");
    if (process.env.P3R_RECOVERY === "1") {
      const saved = await stored();
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByText(/Dấu ấn/).last()).toBeVisible({ timeout: 90_000 });
      assert.deepEqual(await stored(), saved);
      test.steps.push("Reload preserves all committed layout and text values.");
    }
    test.passed = true;
    console.log(`PASS ${width}`);
  } catch (error) {
    test.error = String(error);
    await shot("failure").catch(() => {});
    console.error(`FAIL ${width}`, error);
    process.exitCode = 1;
  } finally {
    await context.close();
    test.video = await page.video()?.path();
  }
}

try {
  for (const [width, height] of sizes) {
    if (!process.env.P3R_WIDTHS || process.env.P3R_WIDTHS.split(",").includes(String(width))) await verify(width, height);
  }
} finally {
  await browser.close();
  await writeFile(join(output, "manifest.json"), JSON.stringify(report, null, 2));
}
