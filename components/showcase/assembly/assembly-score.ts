export const assemblyPhases = [
  { id: "foundation", start: 0, title: "The blank form", copy: "Polished metal gives the first shape to what will become yours.", image: "/showcase/assembly/form.webp", alt: "Unengraved Memora Signet viewed in three-quarter profile" },
  { id: "stone-enter", start: .10, title: "A chosen detail", copy: "A blue sapphire settles into the Signet’s setting.", image: "/showcase/assembly/stone.webp", alt: "A sapphire aligned above the Signet’s prongs" },
  { id: "fingerprint-source", start: .28, title: "A touch, kept", copy: "A sample fingerprint becomes a shallow engraving on the Signet.", image: "/showcase/assembly/fingerprint.webp", alt: "Sample fingerprint engraved into the Signet face" },
  { id: "soundwave-source", start: .48, title: "A voice, held", copy: "On a separate Bar ring, a sample soundwave becomes an engraved line.", image: "/showcase/assembly/soundwave.webp", alt: "Bar ring with a sample soundwave engraved along its face" },
  { id: "box-enter", start: .65, title: "Ready to give", copy: "The finished Signet settles into the velvet-lined box.", image: "/showcase/assembly/box.webp", alt: "Finished Signet seated in an open navy velvet-lined box" },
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

// Each pair is [scroll, model pose]. Repeated model poses are deliberate holds.
export const assemblyPacing = [
  [0, 0], [.088, 0], [.125, .095], [.203, .241], [.263, .241],
  [.297, .326], [.391, .448], [.467, .448], [.565, .585], [.593, .642], [.653, .642],
  [.750, .748], [.803, .748], [.830, .809], [.854, .809],
  [.877, .852], [.892, .865], [.910, .879], [.928, .896],
  [.947, .914], [.952, .919], [.988, .970], [1, 1],
] as const;

export const showroomRevealProgress = .988;
export const showroomRevealStart = .913;

const rates = assemblyPacing.slice(1).map(([scroll, pose], i) =>
  (pose - assemblyPacing[i][1]) / (scroll - assemblyPacing[i][0]));
const tangents = assemblyPacing.map(([scroll], i) => {
  const left = rates[i - 1], right = rates[i];
  if (!left || !right) return 0;
  const before = scroll - assemblyPacing[i - 1][0], after = assemblyPacing[i + 1][0] - scroll;
  // Weighted harmonic mean keeps the cubic shape-preserving. Holds force both adjoining slopes to zero.
  return 3 * (before + after) / ((2 * after + before) / left + (after + 2 * before) / right);
});

export function sampleAssemblyPose(scroll: number) {
  if (scroll <= 0) return 0;
  if (scroll >= 1) return 1;
  const end = assemblyPacing.findIndex(([key]) => key >= scroll);
  const [start, a] = assemblyPacing[end - 1];
  const [stop, b] = assemblyPacing[end];
  const width = stop - start;
  const t = (scroll - start) / width;
  const s = t * t;
  return a + (b - a) * s * (3 - 2 * t) +
    width * (t * (1 - t) ** 2 * tangents[end - 1] + s * (t - 1) * tangents[end]);
}

export const assemblyNotes = [
  { id: "blank", start: .020, inBy: .044, fade: .074, end: .101, title: "The blank form", copy: "Polished metal, ready to make personal.", dock: "right" },
  { id: "stone", start: .182, inBy: .205, fade: .255, end: .276, title: "Sapphire seated", copy: "The stone settles into the Signet’s prongs.", dock: "right" },
  { id: "fingerprint", start: .367, inBy: .396, fade: .449, end: .477, title: "A touch, kept", copy: "The sample fingerprint is engraved in metal.", dock: "left" },
  { id: "soundwave", start: .552, inBy: .581, fade: .633, end: .659, title: "A voice, held", copy: "The waveform settles onto a separate Bar ring.", dock: "right" },
  { id: "ring-seat", start: .732, inBy: .754, fade: .798, end: .817, title: "Seated in velvet", copy: "The finished Signet rests inside the box.", dock: "left" },
  { id: "latch", start: .826, inBy: .836, fade: .853, end: .865, title: "Ready to give", copy: "The lid closes over the finished ring.", dock: "right" },
  { id: "cargo", start: .891, inBy: .905, fade: .930, end: .945, title: "Ready to go", copy: "The box enters through the rear door.", dock: "left" },
  { id: "departure", start: .947, inBy: .954, fade: .968, end: .977, title: "On its way to you", copy: "", dock: "left" },
] as const;

export type AssemblyNote = (typeof assemblyNotes)[number];

export function assemblyNote(progress: number) {
  return assemblyNotes.find(({ start, end }) => progress >= start && progress < end);
}

export function assemblyPhase(progress: number) {
  return assemblyPhases.findLastIndex(({ start }) => progress >= start);
}
