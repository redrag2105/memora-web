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
  "cargo-loaded": .876,
  "vehicle-depart": .894,
} as const;

// Each pair is [scroll, model pose]. Repeated model poses are deliberate holds.
export const assemblyPacing = [
  [0, 0], [.088, 0], [.103, .095], [.203, .241], [.263, .241],
  [.297, .326], [.391, .448], [.467, .448], [.565, .585], [.593, .642], [.653, .642],
  [.751, .748], [.808, .748], [.833, .809], [.865, .809],
  [.902, .855], [.932, .876], [.947, .894], [.988, .937], [1, 1],
] as const;

export const showroomRevealProgress = .988;
export const showroomRevealStart = .951;

export const assemblyNotes = [
  { id: "blank", start: .020, inBy: .044, fade: .074, end: .101, title: "The blank form", copy: "Polished metal, ready to make personal.", dock: "right" },
  { id: "stone", start: .182, inBy: .205, fade: .255, end: .276, title: "Sapphire seated", copy: "The stone settles into the Signet’s prongs.", dock: "right" },
  { id: "fingerprint", start: .367, inBy: .396, fade: .449, end: .477, title: "A touch, kept", copy: "The sample fingerprint is engraved in metal.", dock: "left" },
  { id: "soundwave", start: .552, inBy: .581, fade: .633, end: .659, title: "A voice, held", copy: "The waveform settles onto a separate Bar ring.", dock: "right" },
  { id: "ring-seat", start: .732, inBy: .754, fade: .798, end: .817, title: "Seated in velvet", copy: "The finished Signet rests inside the box.", dock: "left" },
  { id: "latch", start: .826, inBy: .839, fade: .859, end: .874, title: "Ready to give", copy: "The lid closes over the finished ring.", dock: "right" },
  { id: "cargo", start: .896, inBy: .924, fade: .939, end: .954, title: "Ready to go", copy: "The box enters through the rear door.", dock: "left" },
  { id: "departure", start: .954, inBy: .959, fade: .970, end: .979, title: "On its way to you", copy: "", dock: "left" },
] as const;

export type AssemblyNote = (typeof assemblyNotes)[number];

export function assemblyNote(progress: number) {
  return assemblyNotes.find(({ start, end }) => progress >= start && progress < end);
}

export function assemblyPhase(progress: number) {
  return assemblyPhases.findLastIndex(({ start }) => progress >= start);
}
