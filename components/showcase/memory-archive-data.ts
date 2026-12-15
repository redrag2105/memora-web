import { memoryKitNames, memoryKitThumbnail, memoryLayout } from "@/lib/memory-kit";

export type MemoryArchiveEntry = {
  id: string;
  name: string;
  image: string;
  kitThumbnail: string;
  lang?: string;
};

const completedPosters = new Set(["eternal-vow", "wildflower-wishes", "maison-des-souvenirs", "in-full-bloom"]);
const vietnameseNames = new Set(["somewhere-with-you", "pocket-sunshine", "silent-moments", "unsent-letters"]);

// The first entry is the poster sealed in the opening envelope (Rose Keepsake). The last two
// form the left wing of the first five-print spread.
const opening = ["sweet-ribbon", "letters-of-a-lifetime", "pocket-sunshine", "silent-moments", "wildflower-wishes"];
const leftWing = ["eternal-vow", "somewhere-with-you"];
const other = Object.keys(memoryKitNames).filter((id) => !opening.includes(id) && !leftWing.includes(id));

export const lensSampleThumbnail = memoryKitThumbnail({ id: "pocket-sunshine", version: 1 });

export const memoryArchiveEntries: MemoryArchiveEntry[] = [...opening, ...other, ...leftWing].flatMap((id) => {
  const layout = memoryLayout({ kitTemplateId: id, templateVersion: 1 });
  const name = memoryKitNames[id];
  if (!layout || !name) return [];
  const kitThumbnail = memoryKitThumbnail(layout);
  return [{
    id, name,
    kitThumbnail,
    image: completedPosters.has(id) ? `/showcase/memory-archive/${id}.webp` : kitThumbnail,
    lang: vietnameseNames.has(id) ? "vi" : id === "sobre-mi" ? "es" : undefined,
  }];
});
