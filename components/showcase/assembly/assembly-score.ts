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
// [from, to] of the scroll. Gaps between beats are short rests: the model settles
// while the camera keeps a slow drift, so scrolling never meets a dead stage.
// Budgets follow the amount of visible movement in each beat.
export const assemblyBeats = [
  { from: .052, to: .170, pose: .241 }, // turn, sapphire align and seat
  { from: .201, to: .319, pose: .448 }, // fingerprint engraving
  { from: .351, to: .477, pose: .642 }, // SoundWave Bar and the pair
  { from: .509, to: .609, pose: .748 }, // box arrives, Signet lowered into velvet
  { from: .640, to: .695, pose: .809 }, // lid closes
  { from: .719, to: .819, pose: .852 }, // wide camera swing, van arrives
  { from: .819, to: .925, pose: .914 }, // door, lift, load, door
  { from: .925, to: 1, pose: 1 }, // departure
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
  { id: "blank", start: .004, inBy: .021, fade: .049, end: .075, title: "Choose your form", copy: "Start with a silhouette and its available metals.", dock: "right" },
  { id: "stone", start: .123, inBy: .158, fade: .219, end: .241, title: "A chosen detail", copy: "A gemstone adds color on forms with a compatible setting.", dock: "right" },
  { id: "fingerprint", start: .272, inBy: .307, fade: .369, end: .391, title: "Fingerprint", copy: "A fingerprint leaves a personal trace on this Signet.", dock: "left" },
  { id: "soundwave", start: .419, inBy: .452, fade: .527, end: .547, title: "SoundWave", copy: "Choose a meaningful sound instead. Its waveform is engraved on this Bar ring.", dock: "right" },
  { id: "ring-seat", start: .578, inBy: .604, fade: .651, end: .669, title: "Made for you", copy: "Your choices come together in a ring you can wear every day.", dock: "left" },
  { id: "latch", start: .672, inBy: .692, fade: .735, end: .753, title: "Ready to give", copy: "", dock: "right" },
  { id: "cargo", start: .841, inBy: .861, fade: .907, end: .923, title: "Ready for delivery", copy: "", dock: "left" },
  { id: "departure", start: .937, inBy: .949, fade: .970, end: .983, title: "On its way to you", copy: "", dock: "left" },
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
  { id: "voice", label: "SoundWave", from: assemblyBeats[2].from },
  { id: "box", label: "Finish", from: assemblyScrollAt(assemblyPhases[4].start) },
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
  { id: "fingerprint", label: "Sample fingerprint", scan: [assemblyBeats[1].from + .002, .232], flight: [.291, .371] },
  { id: "soundwave", label: "Sample recording", scan: [assemblyBeats[2].from + .002, .384], flight: [.495, .531] },
] as const;

export type AssemblyTrace = (typeof assemblyTraces)[number];

export function assemblyTrace(scroll: number, pose: number) {
  return assemblyTraces.find(({ scan, flight }) => scroll >= scan[0] && pose < flight[1]);
}
