import type { PrototypeDesignDraft, SourcePlan } from "./design-draft";

type CartEntry = NonNullable<PrototypeDesignDraft["cartEntries"]>[number];

export function cartSelectionIsCurrent(selection: CartEntry[], cart: CartEntry[]): boolean {
  return selection.every((entry) => cart.some(({ id, addedAt }) => id === entry.id && addedAt === entry.addedAt));
}

export function isAllNoneSelection(selection: PrototypeDesignDraft): boolean {
  return selection.items.length > 0 && selection.items.every(({ design }) => design.package === "none");
}

export function orderRequiresSourcePlan(selection: PrototypeDesignDraft): boolean {
  const [first, second] = selection.items;
  const chosen = first?.design.package;
  return (chosen === "fingerprint" || chosen === "soundwave") && chosen === second?.design.package;
}

export function resolveOrderSourcePlan(selection: PrototypeDesignDraft, choice: SourcePlan | null): SourcePlan | null {
  if (orderRequiresSourcePlan(selection)) return choice === "shared" || choice === "separate" ? choice : null;
  const packages = selection.items.map(({ design }) => design.package);
  return packages.includes("fingerprint") && packages.includes("soundwave") ? "separate" : null;
}
