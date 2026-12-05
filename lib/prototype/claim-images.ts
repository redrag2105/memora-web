import { claimImageTypes, maxClaimImageBytes, type ClaimEvidence } from "./after-sales";
import { orderReference } from "./orders";

const imageStore = "images";

function openClaimImages(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("memora.claim-images.v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(imageStore);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function writeClaimImages(write: (store: IDBObjectStore) => void) {
  const database = await openClaimImages();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(imageStore, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      write(transaction.objectStore(imageStore));
    });
  } finally {
    database.close();
  }
}

export async function saveClaimImages(files: File[]): Promise<ClaimEvidence[]> {
  if (files.length > 3 || files.some((file) => !claimImageTypes.includes(file.type) ||
    !file.size || file.size > maxClaimImageBytes || !file.name.trim() || file.name.length > 180)) {
    throw new Error("Choose up to three JPG, PNG or WebP photos, each 5 MB or smaller.");
  }
  if (!files.length) return [];
  const evidence = files.map((file) => ({ id: orderReference("PHOTO-"), name: file.name, type: file.type, size: file.size }));
  try {
    await writeClaimImages((store) => files.forEach((file, index) => store.add(file, evidence[index].id)));
  } catch {
    throw new Error("The photos couldn't be saved. Free some browser storage or try smaller photos.");
  }
  return evidence;
}

export async function removeClaimImages(evidence: ClaimEvidence[]) {
  if (evidence.length) await writeClaimImages((store) => evidence.forEach(({ id }) => store.delete(id)));
}

export async function readClaimImage(id: string): Promise<Blob | undefined> {
  const database = await openClaimImages();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(imageStore, "readonly").objectStore(imageStore).get(id);
      request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : undefined);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}
