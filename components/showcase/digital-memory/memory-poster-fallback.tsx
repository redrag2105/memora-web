"use client";

import { MemoryPoster } from "@/components/account/memory-poster";
import { defaultMemoryCrop, memoryLayout } from "@/lib/memory-kit";
import type { MemoryArchiveEntry } from "../memory-archive-data";

const samplePhoto = { url: "/image/memory-card-01.jpg", crop: defaultMemoryCrop };

export function MemoryPosterFallback({ entry }: { entry: MemoryArchiveEntry }) {
  const layout = memoryLayout({ kitTemplateId: entry.id, templateVersion: 1 });
  if (!layout) return <p>This sample poster is unavailable.</p>;

  return (
    <div role="img" aria-label={`Alternate sample of ${entry.name}`}>
      <MemoryPoster layout={layout} data={{ text: { title: entry.name, recipientName: "An" }, photos: {} }}
        localPhotos={{ photo_main: samplePhoto, photo_2: samplePhoto }} />
    </div>
  );
}
