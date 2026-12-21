import { createScrollPace } from "../scroll-pace.ts";

export const assemblyPhases = [
  { id: "foundation", start: 0, title: "The blank form", copy: "Polished metal gives the first shape to what will become yours.", image: "/showcase/assembly/form.webp", alt: "Unengraved Memora Signet viewed in three-quarter profile" },
  { id: "stone-enter", start: .10, title: "A chosen detail", copy: "Add a gemstone where the form offers a compatible setting.", image: "/showcase/assembly/stone.webp", alt: "A sapphire aligned above the Signet’s prongs" },
  { id: "fingerprint-source", start: .28, title: "Fingerprint", copy: "A fingerprint leaves a personal trace on the Signet.", image: "/showcase/assembly/fingerprint.webp", alt: "Sample fingerprint engraved into the Signet face" },
  { id: "soundwave-source", start: .48, title: "SoundWave", copy: "Choose a meaningful sound instead. Its waveform is engraved on this Bar ring.", image: "/showcase/assembly/soundwave.webp", alt: "Bar ring with a sample soundwave engraved along its face" },
  { id: "box-enter", start: .65, title: "Made for you", copy: "Your choices come together in a ring you can wear every day.", image: "/showcase/assembly/box.webp", alt: "Finished Signet seated in an open navy velvet-lined box" },
  { id: "vehicle-enter", start: .83, title: "On its way", copy: "The boxed ring starts its journey to the person it was made for.", image: "/showcase/assembly/delivery.webp", alt: "Navy Memora delivery van at the end of the design journey" },
] as const;

export const assemblyCues = {
  "stone-seat": .241,
  "fingerprint-transfer": .416,
  "fingerprint-finished": .448,
  "soundwave-transfer": .565,
  "soundwave-finished": .585,
  "pair-approach": .598,
  "pair-reveal": .612,
  "ring-placement": .748,
  "lid-lower": .767,
  "box-close": .809,
  "vehicle-enter": .833,
  "vehicle-stop": .852,
  "door-open": .865,
  "cargo-lift": .869,
  "cargo-dock": .873,
  "cargo-level": .879,
  "cargo-loaded": .896,
  "door-close": .899,
  "door-closed": .914,
  "vehicle-depart": .919,
  "vehicle-clear": .970,
} as const;

// Allocate scroll by action. Reading beats move slowly through the finished poses,
// while contact, box clearance and cargo still use their original pose coordinates.
export const assemblyPace = [
  [0, 0],
  [.055, .10], // Tilt the blank before bringing in the stone.
  [.127, assemblyCues["stone-seat"]],
  [.184, .291], // Read the sample before it carries into the Signet.
  [.274, assemblyCues["fingerprint-finished"]],
  [.321, .47], // Let the viewer read the finished engraving.
  [.377, .525],
  [.433, .598],
  [.474, .646],
  [.523, .720],
  [.555, assemblyCues["ring-placement"]],
  [.583, assemblyCues["lid-lower"]],
  [.633, assemblyCues["box-close"]],
  [.661, assemblyCues["vehicle-enter"]],
  [.718, assemblyCues["vehicle-stop"]],
  [.765, assemblyCues["door-open"]],
  [.786, assemblyCues["cargo-lift"]],
  [.828, assemblyCues["cargo-level"]],
  [.892, assemblyCues["cargo-loaded"]],
  [.941, assemblyCues["door-closed"]],
  [.948, assemblyCues["vehicle-depart"]],
  [.980, assemblyCues["vehicle-clear"]],
  [1, 1],
] as const;

export const sampleAssemblyPose = createScrollPace(assemblyPace);

export const showroomRevealProgress = .988;

// Velocity profile of one beat: an eased onset with zero acceleration, a steady
// glide, then a longer settle that carries the object's momentum into its rest.
const onset = .32, settle = .44, cruise = 1 / (1 - (onset + settle) / 2);
export function weightedGlide(value: number) {
  const t = Math.min(1, Math.max(0, value));
  if (t <= onset) {
    const u = t / onset;
    return cruise * onset * u ** 3 * (1 - u / 2);
  }
  if (t >= 1 - settle) {
    const w = (1 - t) / settle;
    return 1 - cruise * settle * w ** 3 * (1 - w / 2);
  }
  return cruise * (onset / 2 + t - onset);
}

/** The first scroll position whose pose reaches the given pose. */
export function assemblyScrollAt(pose: number) {
  let low = 0, high = 1;
  for (let step = 0; step < 32; step++) {
    const middle = (low + high) / 2;
    if (sampleAssemblyPose(middle) >= pose) high = middle;
    else low = middle;
  }
  return high;
}

export const showroomRevealStart = assemblyScrollAt(assemblyCues["vehicle-depart"]);

// Copy follows the object cue when the scroll distance between poses changes.
export const assemblyNotes = ([
  { id: "blank", window: [.003, .023, .082, .103], title: "Choose your form", copy: "Start with a silhouette and its available metals.", dock: "right" },
  { id: "stone", window: [.107, .14, .231, .264], title: "A chosen detail", copy: "A gemstone adds color on forms with a compatible setting.", dock: "right" },
  { id: "fingerprint", window: [.406, .443, .476, .506], title: "Fingerprint", copy: "A fingerprint leaves a personal trace on this Signet.", dock: "left" },
  { id: "soundwave", window: [.554, .584, .608, .625], title: "SoundWave", copy: "Choose a meaningful sound instead. Its waveform is engraved on this Bar ring.", dock: "right" },
  { id: "finished-pair", window: [.629, .645, .683, .708], title: "Made yours", copy: "Your choices come together in a ring you can wear every day.", dock: "left" },
  { id: "latch", window: [.783, .805, .821, .835], title: "Ready to give", copy: "", dock: "right" },
  { id: "cargo", window: [.859, .872, .905, .922], title: "Ready for delivery", copy: "", dock: "left" },
  { id: "departure", window: [.926, .939, .967, .986], title: "On its way to you", copy: "", dock: "left" },
] as const).map(({ window: [start, inBy, fade, end], ...note }) => ({
  ...note, start: assemblyScrollAt(start), inBy: assemblyScrollAt(inBy), fade: assemblyScrollAt(fade), end: assemblyScrollAt(end),
}));

export type AssemblyNote = (typeof assemblyNotes)[number];

export function assemblyNote(progress: number) {
  return assemblyNotes.find(({ start, end }) => progress >= start && progress < end);
}

export function assemblyPhase(progress: number) {
  return assemblyPhases.findLastIndex(({ start }) => progress >= start);
}

// The step index under the stage. Touch and Voice start with their beats, when
// the sample trace first appears; the other steps follow the phase poses.
export const assemblySteps = [
  { id: "form", label: "Form", from: 0 },
  { id: "stone", label: "Stone", from: assemblyScrollAt(assemblyPhases[1].start) },
  { id: "touch", label: "Fingerprint", from: assemblyScrollAt(.258) },
  { id: "voice", label: "SoundWave", from: assemblyScrollAt(.477) },
  { id: "box", label: "Finish", from: assemblyScrollAt(assemblyCues["pair-reveal"]) },
  { id: "journey", label: "Delivery", from: assemblyScrollAt(assemblyPhases[5].start) },
] as const;

export function assemblyStep(scroll: number) {
  return Math.max(0, assemblySteps.findLastIndex(({ from }) => scroll >= from));
}

// The sample trace drawn as a flat specimen beside the ring before it becomes material.
// `scan` is in scroll units: the specimen is drawn at the start of its beat while the
// ring is still turning. `flight` is in pose units and matches the stage's tracePose
// draw and approach cues: the specimen shrinks onto the floating source as that draws.
export const assemblyTraces = [
  { id: "fingerprint", label: "Sample fingerprint", scan: [assemblyScrollAt(.258), assemblyScrollAt(.289)], flight: [.291, .371] },
  { id: "soundwave", label: "Sample recording", scan: [assemblyScrollAt(.477), assemblyScrollAt(.493)], flight: [.495, .531] },
] as const;

export type AssemblyTrace = (typeof assemblyTraces)[number];

export function assemblyTrace(scroll: number, pose: number) {
  return assemblyTraces.find(({ scan, flight }) => scroll >= scan[0] && pose < flight[1]);
}
