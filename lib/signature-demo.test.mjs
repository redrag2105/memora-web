import test from "node:test";
import assert from "node:assert/strict";
import { demoLivePackage, demoMemoryEligible, demoServices, demoSignatureStatus, emptySignatureDemo, newDemoChoice, replaceDemoChoice,
  inspectOriginalEngravingText, replaceDemoChoices, signatureDemoEstimate, signatureDemoIssues, validateDemoText } from "./catalog/signature-demo.ts";
import { signatureDemoEnabled, signatureDemoHref } from "./catalog/signature-demo-route.ts";

test("all eight default-layout combinations are valid in the broad fixture", () => {
  for (let mask = 0; mask < 8; mask++) {
    const choices = demoServices.filter((_, index) => mask & (1 << index)).map(newDemoChoice);
    const state = replaceDemoChoices({ ...emptySignatureDemo, noEngravingSelected: mask === 0 }, choices);
    assert.deepEqual(signatureDemoIssues(state), {});
    assert.equal(signatureDemoEstimate(state).ready, mask === 0);
    assert.equal(demoMemoryEligible(choices), Boolean(mask & 3));
  }
});

test("overlap and profile exclusions affect both services while retaining their committed state", () => {
  const text = { ...newDemoChoice("TEXT"), text: "Mãi yêu", prepared: true };
  const wave = { ...newDemoChoice("SOUNDWAVE"), prepared: true };
  const state = replaceDemoChoices(emptySignatureDemo, [text, wave]);
  const conflict = replaceDemoChoice(state, { ...wave, zone: "inside", prepared: false });
  assert.match(signatureDemoIssues(conflict).TEXT, /SoundWave also uses inside band/);
  assert.match(signatureDemoIssues(conflict).SOUNDWAVE, /Text engraving also uses inside band/);
  assert.deepEqual(conflict.choices[0], text);
  assert.equal(signatureDemoEstimate(conflict).ready, false);
  const narrowed = { ...state, profile: "narrow" };
  assert.equal(Object.keys(signatureDemoIssues(narrowed)).length, 2);
  assert.equal(narrowed.choices.length, 2);
  assert.equal(signatureDemoEstimate(state).ready, true);
});

test("clearing services clears Memory eligibility and retains local previews", () => {
  const fingerprint = newDemoChoice("FINGERPRINT");
  const wave = { ...newDemoChoice("SOUNDWAVE"), prepared: true };
  assert.match(demoSignatureStatus(fingerprint), /Sample preview/);
  assert.match(demoSignatureStatus({ ...fingerprint, prepared: true }), /In-store/);
  assert.match(demoSignatureStatus(wave), /Sample waveform · Preview only/);
  const state = { ...emptySignatureDemo, choices: [fingerprint, wave], memory: true };
  const cleared = replaceDemoChoices(state, []);
  assert.deepEqual(cleared.choices, []);
  assert.equal(cleared.memory, false);
  assert.deepEqual(cleared.retainedChoices, { FINGERPRINT: fingerprint, SOUNDWAVE: wave });
});

test("the demo text validator handles combining marks, unsupported glyphs and length", () => {
  const text = newDemoChoice("TEXT");
  assert.equal(validateDemoText({ ...text, text: "Ky\u0301 u\u031b\u0301c" }).state, "valid");
  assert.equal(validateDemoText({ ...text, text: "❤️" }).state, "invalid-glyph");
  assert.equal(validateDemoText({ ...text, text: "A".repeat(19) }).state, "too-long");
  assert.equal(validateDemoText({ ...text, text: " " }).state, "blank");
});

test("local preview opens by default and its switches are ignored in production", () => {
  const original = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    assert.equal(signatureDemoEnabled("1"), false);
    assert.equal(signatureDemoEnabled(undefined), false);
    process.env.NODE_ENV = "development";
    assert.equal(signatureDemoEnabled("1"), true);
    assert.equal(signatureDemoEnabled(undefined), true);
    assert.equal(signatureDemoEnabled("0"), false);
    assert.equal(signatureDemoEnabled(["1"]), false);
    assert.equal(signatureDemoHref("/design/a?preset=1#view"), "/design/a?preset=1&engravingDemo=1#view");
    assert.equal(signatureDemoHref("/design/a?engravingDemo=1&preset=1", false), "/design/a?engravingDemo=0&preset=1");
  } finally {
    if (original === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original;
  }
});

test("the legacy catalog maps a single SoundWave sample to its published package", () => {
  const sound = newDemoChoice("SOUNDWAVE");
  const state = replaceDemoChoices(emptySignatureDemo, [sound]);
  const published = ["NONE", "SOUNDWAVE"];
  assert.equal(demoLivePackage(emptySignatureDemo, published), undefined);
  assert.equal(demoLivePackage({ ...emptySignatureDemo, noEngravingSelected: true }, published), "NONE");
  assert.equal(demoLivePackage(state, published), "SOUNDWAVE");
  assert.equal(demoLivePackage(replaceDemoChoice(state, { ...sound, method: "now" }), published), undefined);
  assert.equal(demoLivePackage(replaceDemoChoice(state, { ...sound, zone: "inside" }), published), undefined);
  assert.equal(demoLivePackage(replaceDemoChoices(state, [sound, newDemoChoice("TEXT")]), published), undefined);
  assert.equal(demoLivePackage(state, ["NONE"]), undefined);
});
test("Original engraving counts Vietnamese graphemes, spaces and a line break against one budget", () => {
  const inspect = (value) => inspectOriginalEngravingText(value, "shoulder", "serif");
  assert.deepEqual(inspect("Ky\u0301\r\n ức"), { count: 6, state: "valid" });
  assert.deepEqual(inspect(`${"ấ".repeat(9)}\n${"a".repeat(9)}`), { count: 19, state: "too-long" });
  assert.deepEqual(inspect("A\n\nB"), { count: 4, state: "lines" });
  assert.deepEqual(inspect("A 💕"), { count: 3, state: "invalid-glyph" });
  assert.deepEqual(inspect("Thương\nmãi nhé".normalize("NFD")), inspect("Thương\nmãi nhé"));
  assert.deepEqual(inspect("a" + "\u0301".repeat(170)), { count: 1, state: "too-complex" });
});
