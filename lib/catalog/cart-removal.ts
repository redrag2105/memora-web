export class CartRemovalScopeChanged extends Error {}

type Snapshot = { id?: string; items: readonly { draftId: string }[] };
type Failure = "changed" | "stop" | "session";

export async function removeCartSelection<T>({
  ids, initial, view, canRemove, read, remove, failure, signal,
}: {
  ids: readonly string[];
  initial: T;
  view: (cart: T) => Snapshot;
  canRemove: (cart: T, id: string) => boolean;
  read: (signal: AbortSignal) => Promise<T>;
  remove: (cart: T, id: string, signal: AbortSignal) => Promise<T>;
  failure: (error: unknown) => Failure;
  signal: AbortSignal;
}) {
  const requested = [...new Set(ids)];
  const expectedId = view(initial).id;
  if (!expectedId) throw new CartRemovalScopeChanged();
  let cart = initial;
  const confirmed = new Set<string>();
  let refreshRequired = false;
  const requestSignal = () => AbortSignal.any([signal, AbortSignal.timeout(30_000)]);
  function accept(next: T) {
    signal.throwIfAborted();
    if (view(next).id !== expectedId) throw new CartRemovalScopeChanged();
    cart = next;
  }
  const contains = (id: string) => view(cart).items.some(({ draftId }) => draftId === id);
  const checkError = (error: unknown) => {
    signal.throwIfAborted();
    if (error instanceof CartRemovalScopeChanged || failure(error) === "session") throw new CartRemovalScopeChanged();
  };

  try {
    accept(await read(requestSignal()));
  } catch (error) {
    checkError(error);
    return { cart, removed: 0, failed: requested.length, refreshRequired: true };
  }
  if (requested.some((id) => contains(id) && !canRemove(cart, id))) {
    return { cart, removed: 0, failed: requested.length, refreshRequired: false };
  }
  for (const id of requested) {
    signal.throwIfAborted();
    if (!contains(id)) {
      confirmed.add(id);
      continue;
    }
    if (!canRemove(cart, id)) continue;
    try {
      accept(await remove(cart, id, requestSignal()));
      if (contains(id)) throw new Error("Removal could not be verified.");
      confirmed.add(id);
    } catch (error) {
      checkError(error);
      try {
        accept(await read(requestSignal()));
        if (!contains(id)) confirmed.add(id);
      } catch (readError) {
        checkError(readError);
        refreshRequired = true;
      }
      if (refreshRequired || failure(error) !== "changed") break;
    }
  }
  return { cart, removed: confirmed.size, failed: requested.length - confirmed.size, refreshRequired };
}

export function cartRemovalMessage(removed: number, failed: number) {
  const label = (count: number) => `${count} ${count === 1 ? "ring" : "rings"}`;
  return [
    removed > 0 && `${label(removed)} removed.`,
    failed > 0 && `${label(failed)} couldn't be removed.`,
  ].filter(Boolean).join(" ");
}
