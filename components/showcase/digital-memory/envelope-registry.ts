import manifest from "./envelope-manifest.json" with { type: "json" };

// The supplied manifest is the geometry contract. Every layer shares its artboard, so the scene
// registers them with one scale and the hinge, seal and pocket are read from here, not tuned.
const root = "/showcase/digital-memory/envelopes/";
export const envelopeArtboard = manifest.artboard;
export const envelopeOpenAngle = manifest.hinge.rotationXOpen;

const layerUrl = (path: string) => `${root}${path}?v=${manifest.version}`;
export const envelopeStyles = manifest.styles.map(({ id, name, body, hinge, flapHeight, sealCenter, posterInside, rects, layers }) => ({
  id, name, body, hinge, flapHeight, sealCenter, posterInside, sealBounds: rects["wax-seal"],
  back: layerUrl(layers["envelope-back"]),
  front: layerUrl(layers["envelope-front"]),
  flapOuter: layerUrl(layers["flap-outer"]),
  flapInner: layerUrl(layers["flap-inner"]),
  seal: layerUrl(layers["wax-seal"]),
}));

export type EnvelopeStyle = (typeof envelopeStyles)[number];

// The V3 manifest's suggestions are display names. Pair known Memory Kit IDs explicitly.
const templateGroups = {
  "midnight-signature": ["sobre-mi", "silent-moments"],
  "ivory-vow": ["eternal-vow", "forever-always", "maison-des-souvenirs"],
  "sage-ripple": ["pocket-sunshine", "little-things", "wildflower-wishes", "in-full-bloom"],
  "rose-keepsake": ["sweet-ribbon", "to-my-dearest"],
  "saigon-heritage": ["somewhere-with-you", "letters-of-a-lifetime", "unsent-letters"],
};
const byTemplate = new Map(Object.entries(templateGroups).flatMap(([style, templates]) =>
  templates.map((template) => [template, style] as const)));
const aliases = new Map(Object.entries(manifest.aliases));

export function envelopeById(id: string) {
  return envelopeStyles.find((style) => style.id === (aliases.get(id) ?? id));
}

/** Editorial pairing from the asset kit. It is presentation only, not template availability. */
export function envelopeFor(templateId: string) {
  const id = byTemplate.get(templateId) ?? "ivory-vow";
  return envelopeById(id) ?? envelopeStyles[0];
}

const preparedEnvelopes = new Map<string, Promise<void>>();

export function prepareEnvelope(envelope: EnvelopeStyle, view: "sealed" | "open" = "open") {
  const key = `${envelope.id}:${view}`;
  const pending = preparedEnvelopes.get(key);
  if (pending) return pending;
  const { back, front, flapOuter, flapInner, seal } = envelope;
  const layers = view === "sealed" ? [front, flapOuter, seal] : [back, front, flapOuter, flapInner, seal];
  const request = Promise.all(layers.map((src) => {
    const image = new window.Image();
    image.src = src;
    return image.decode();
  })).then(() => undefined).catch((error: unknown) => {
    if (preparedEnvelopes.get(key) === request) preparedEnvelopes.delete(key);
    throw error;
  });
  preparedEnvelopes.set(key, request);
  return request;
}
