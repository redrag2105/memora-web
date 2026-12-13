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

// A normalized scroll score and its corresponding model poses. Narrow pose ranges
// around contacts make room for reading and let the objects settle at their anchors.
export const assemblyPacing = [
  [0, 0], [.084, .10], [.203, .241], [.239, .25], [.258, .28],
  [.373, .416], [.421, .452], [.444, .48], [.546, .565], [.600, .613],
  [.631, .65], [.725, .748], [.766, .762], [.800, .809], [.830, .832],
  [.887, .876], [.919, .894], [.951, .937], [1, 1],
] as const;

export const showroomRevealProgress = .918;

export const assemblyNotes = [
  { id: "blank", start: .018, inBy: .032, fade: .070, end: .093, title: "The blank form", copy: "Polished metal, ready to make personal.", dock: "left" },
  { id: "stone", start: .237, inBy: .244, fade: .258, end: .280, title: "Sapphire seated", copy: "The stone settles into the Signet’s prongs.", dock: "right" },
  { id: "fingerprint", start: .438, inBy: .449, fade: .465, end: .483, title: "A touch, kept", copy: "The sample fingerprint is now engraved in metal.", dock: "left" },
  { id: "soundwave", start: .576, inBy: .586, fade: .617, end: .646, title: "A voice, held", copy: "The sample waveform settles onto a separate Bar ring.", dock: "right" },
  { id: "ring-seat", start: .744, inBy: .749, fade: .759, end: .770, title: "Seated in velvet", copy: "The finished Signet rests inside the box.", dock: "left" },
  { id: "latch", start: .805, inBy: .811, fade: .819, end: .832, title: "Ready to give", copy: "The lid closes over the finished ring.", dock: "right" },
  { id: "cargo", start: .873, inBy: .877, fade: .891, end: .907, title: "Ready to go", copy: "The box is loaded through the rear door.", dock: "left" },
] as const;

export type AssemblyNote = (typeof assemblyNotes)[number];

export function assemblyNote(progress: number) {
  return assemblyNotes.find(({ start, end }) => progress >= start && progress < end);
}

export function assemblyPhase(progress: number) {
  return assemblyPhases.findLastIndex(({ start }) => progress >= start);
}
