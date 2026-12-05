import assert from "node:assert/strict";
import test from "node:test";
import { parseEngravingExamples } from "./engraving-examples.ts";

const sampleSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0L10 10"/></svg>';
const option = (code, name) => ({ code, name, sampleSvg, description: "Example description" });

test("reads the WAVECODE style names and default from the public API envelope", () => {
  const styles = [option("CLASSIC", "Cổ điển"), option("HAIRLINE", "Nét mảnh")];
  assert.deepEqual(
    parseEngravingExamples("soundwave", { data: { defaultStyle: "CLASSIC", styles } }),
    { defaultCode: "CLASSIC", options: styles },
  );
});

test("reads Fingerprint frames without requiring soundwave-specific fields", () => {
  const shapes = [option("NATURAL", "Tự nhiên"), option("CIRCLE", "Khung tròn")];
  assert.deepEqual(
    parseEngravingExamples("fingerprint", { data: { defaultShape: "NATURAL", shapes } }),
    { defaultCode: "NATURAL", options: shapes },
  );
});

test("rejects an invalid reference payload rather than passing it off as live examples", () => {
  assert.throws(() => parseEngravingExamples("soundwave", { data: [] }));
  assert.throws(() => parseEngravingExamples("fingerprint", {
    data: { defaultShape: "CIRCLE", shapes: [{ ...option("CIRCLE", "Khung tròn"), sampleSvg: "<html/>" }] },
  }));
  assert.throws(() => parseEngravingExamples("fingerprint", {
    data: { defaultShape: "NATURAL", shapes: [option("CIRCLE", "Khung tròn")] },
  }));
});
