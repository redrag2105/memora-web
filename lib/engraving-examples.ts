export const ENGRAVING_EXAMPLE_ENDPOINTS = {
  soundwave: "/personalization/soundwave/styles",
  fingerprint: "/personalization/fingerprint/frames",
} as const;

export type EngravingExampleKind = keyof typeof ENGRAVING_EXAMPLE_ENDPOINTS;

interface EngravingExample {
  code: string;
  name: string;
  description: string;
  sampleSvg: string;
}

export interface EngravingExamples {
  defaultCode: string;
  options: EngravingExample[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseOption(value: unknown): EngravingExample {
  if (
    !isRecord(value) ||
    typeof value.code !== "string" || !value.code.trim() ||
    typeof value.name !== "string" || !value.name.trim() ||
    typeof value.description !== "string" ||
    typeof value.sampleSvg !== "string" ||
    !/^\s*(?:<\?xml[^>]*\?>\s*)?<svg[\s>][\s\S]*<\/svg>\s*$/.test(value.sampleSvg)
  ) {
    throw new Error("Invalid engraving example");
  }
  const { code, name, description, sampleSvg } = value;
  return { code, name, description, sampleSvg };
}

export function parseEngravingExamples(kind: EngravingExampleKind, envelope: unknown): EngravingExamples {
  return readExamples(kind, envelope, parseOption);
}

export function parseEngravingStyleList(kind: EngravingExampleKind, envelope: unknown) {
  return readExamples(kind, envelope, (value: unknown) => {
    if (!isRecord(value) || typeof value.code !== "string" || !value.code.trim() || typeof value.name !== "string" || !value.name.trim()) {
      throw new Error("Invalid engraving style");
    }
    return { code: value.code, name: value.name };
  });
}

function readExamples<T extends { code: string }>(kind: EngravingExampleKind, envelope: unknown, readOption: (option: unknown) => T) {
  if (!isRecord(envelope) || !isRecord(envelope.data)) {
    throw new Error("Invalid engraving examples payload");
  }
  const { data } = envelope;
  const defaultCode = kind === "soundwave" ? data.defaultStyle : data.defaultShape;
  const items = kind === "soundwave" ? data.styles : data.shapes;
  if (typeof defaultCode !== "string" || !Array.isArray(items)) {
    throw new Error("Missing engraving examples or default");
  }
  const options = items.map(readOption);
  if (new Set(options.map(({ code }) => code)).size !== options.length ||
      !options.some(({ code }) => code === defaultCode)) {
    throw new Error("Invalid engraving example codes");
  }
  return { defaultCode, options };
}
