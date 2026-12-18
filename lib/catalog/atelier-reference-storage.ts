import { studioDraftLifetime } from "./studio-draft.ts";

const store = "images";
type Reference = { key: string; file: File; expires: number };

async function transact<T>(mode: IDBTransactionMode, run: (storage: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("memora-atelier-private-references", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(store, { keyPath: "key" }).createIndex("expires", "expires");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const storage = tx.objectStore(store);
      if (mode === "readwrite") {
        const expired = storage.index("expires").openCursor(IDBKeyRange.upperBound(Date.now()));
        expired.onsuccess = () => {
          const cursor = expired.result;
          if (cursor) { cursor.delete(); cursor.continue(); }
        };
      }
      const request = run(storage);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}

const referenceKey = (owner: string, id: string) => `${owner}:${id}`;

export function storeAtelierReference(owner: string, id: string, file: File) {
  const value: Reference = { key: referenceKey(owner, id), file, expires: Date.now() + studioDraftLifetime };
  return transact("readwrite", (storage) => storage.put(value));
}

export async function readAtelierReference(owner: string, id: string) {
  const result: Reference | undefined = await transact("readonly", (storage) => storage.get(referenceKey(owner, id)));
  return result && result.expires > Date.now() ? result.file : undefined;
}

export function deleteAtelierReference(owner: string, id: string) {
  return transact("readwrite", (storage) => storage.delete(referenceKey(owner, id)));
}
