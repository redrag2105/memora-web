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
  "box-close": .809,
  "vehicle-enter": .833,
  "vehicle-stop": .852,
  "door-open": .865,
  "cargo-lift": .869,
  "cargo-level": .879,
  "cargo-loaded": .896,
  "door-closed": .914,
  "vehicle-depart": .919,
  "vehicle-clear": .970,
} as const;

// Each beat glides the model pose from the previous beat's pose to its own across
// [from, to] of the scroll. Pose cues describe physical contacts independently
// of the time given to each sample, engraving, and finished composition.
export const assemblyBeats = [
  { from: .045, to: .136, pose: assemblyCues["stone-seat"] },
  { from: .167, to: .232, pose: .291 }, // sample fingerprint beside the Signet
  { from: .246, to: .321, pose: assemblyCues["fingerprint-finished"] },
  { from: .399, to: .462, pose: .495 }, // sample recording beside the Bar
  { from: .478, to: .549, pose: .596 }, // engraved Bar hold before the pair closes in
  { from: .605, to: .642, pose: .642 },
  { from: .701, to: .764, pose: assemblyCues["ring-placement"] },
  { from: .775, to: .809, pose: assemblyCues["box-close"] },
  { from: .816, to: .862, pose: assemblyCues["vehicle-stop"] },
  { from: .862, to: .934, pose: assemblyCues["door-closed"] },
  { from: .934, to: 1, pose: 1 },
] as const;

export const showroomRevealProgress = .988;
export const showroomRevealStart = .913;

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

export function sampleAssemblyPose(scroll: number) {
  if (scroll <= 0) return 0;
  if (scroll >= 1) return 1;
  let pose = 0;
  for (const beat of assemblyBeats) {
    if (scroll <= beat.from) return pose;
    if (scroll < beat.to) return pose + (beat.pose - pose) * weightedGlide((scroll - beat.from) / (beat.to - beat.from));
    pose = beat.pose;
  }
  return pose;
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

// Each note enters as one block while its beat settles, stays through the rest,
// and leaves once the following beat is under way.
export const assemblyNotes = [
  { id: "blank", start: .004, inBy: .021, fade: .048, end: .071, title: "Choose your form", copy: "Start with a silhouette and its available metals.", dock: "right" },
  { id: "stone", start: .106, inBy: .130, fade: .157, end: .174, title: "A chosen detail", copy: "A gemstone adds color on forms with a compatible setting.", dock: "right" },
  { id: "fingerprint", start: .288, inBy: .313, fade: .392, end: .411, title: "Fingerprint", copy: "A fingerprint leaves a personal trace on this Signet.", dock: "left" },
  { id: "soundwave", start: .522, inBy: .547, fade: .612, end: .632, title: "SoundWave", copy: "Choose a meaningful sound instead. Its waveform is engraved on this Bar ring.", dock: "right" },
  { id: "finished-pair", start: .634, inBy: .649, fade: .695, end: .716, title: "Made yours", copy: "Your choices come together in a ring you can wear every day.", dock: "left" },
  { id: "latch", start: .787, inBy: .802, fade: .824, end: .839, title: "Ready to give", copy: "", dock: "right" },
  { id: "cargo", start: .875, inBy: .887, fade: .917, end: .929, title: "Ready for delivery", copy: "", dock: "left" },
  { id: "departure", start: .946, inBy: .956, fade: .970, end: .982, title: "On its way to you", copy: "", dock: "left" },
] as const;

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
  { id: "touch", label: "Fingerprint", from: assemblyBeats[1].from },
  { id: "voice", label: "SoundWave", from: assemblyBeats[3].from },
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
  { id: "fingerprint", label: "Sample fingerprint", scan: [assemblyBeats[1].from + .002, .218], flight: [.291, .371] },
  { id: "soundwave", label: "Sample recording", scan: [assemblyBeats[3].from + .002, .450], flight: [.495, .531] },
] as const;

export type AssemblyTrace = (typeof assemblyTraces)[number];

export function assemblyTrace(scroll: number, pose: number) {
  return assemblyTraces.find(({ scan, flight }) => scroll >= scan[0] && pose < flight[1]);
}
