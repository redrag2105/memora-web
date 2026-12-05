"use client";

import { useState } from "react";
import { claimImageTypes, type ClaimEvidence } from "@/lib/prototype/after-sales";
import { readClaimImage, removeClaimImages, saveClaimImages } from "@/lib/prototype/claim-images";

export async function saveWithClaimImages(data: FormData, save: (evidence: ClaimEvidence[]) => Promise<boolean>) {
  const files = data.getAll("photos").filter((item): item is File => item instanceof File && Boolean(item.name));
  const evidence = await saveClaimImages(files);
  let saved = false;
  try {
    saved = await save(evidence);
    return saved;
  } finally {
    if (!saved) await removeClaimImages(evidence).catch(() => {});
  }
}

export function ClaimPhotoInput() {
  const [files, setFiles] = useState<string[]>([]);
  return (
    <label className="block min-w-0 space-y-1 text-sm">
      <span className="block font-medium">Photos (optional)</span>
      <span className="block text-shop-muted">Up to three JPG, PNG or WebP files, 5 MB each. Photos are stored in this browser.</span>
      <input className="block w-full min-w-0 rounded-xl border border-ring-primary/20 bg-white p-2 file:mr-2 file:rounded-lg file:border-0 file:bg-ring-background file:px-3 file:py-1.5"
        name="photos" type="file" accept={claimImageTypes.join(",")} multiple
        onChange={(event) => setFiles(Array.from(event.target.files ?? [], (file) => file.name))} />
      {files.length > 0 && <ul className="list-inside list-disc text-xs text-shop-muted wrap-anywhere">
        {files.map((name, index) => <li key={index}>{name}</li>)}
      </ul>}
    </label>
  );
}

export function ClaimPhotoLinks({ evidence }: { evidence: ClaimEvidence[] }) {
  const [error, setError] = useState("");
  if (!evidence.length) return null;

  async function download(file: ClaimEvidence) {
    setError("");
    try {
      const image = await readClaimImage(file.id);
      if (!image) throw new Error();
      const url = URL.createObjectURL(image);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("This photo is unavailable in this browser.");
    }
  }

  return (
    <div className="space-y-1">
      <ul className="space-y-1">
        {evidence.map((file) => <li key={file.id}>
          <button className="cursor-pointer text-left text-sm underline underline-offset-4 wrap-anywhere" type="button" onClick={() => download(file)}>
            Download {file.name}
          </button>
        </li>)}
      </ul>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </div>
  );
}
