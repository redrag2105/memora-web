import {
  validatePrototypeDraft,
  type PrototypeDesignDraft,
} from "@/lib/prototype/design-draft";
import {
  savePrototypeCartSelection,
  type PrototypeSavedCartItem,
} from "@/lib/prototype/cart";
import { prototypeCertifiedIssue } from "@/lib/prototype/orders";

export type SaveDesignToCartResult = {
  items: PrototypeSavedCartItem[];
  syncToken: string;
};

/**
 * Save configured Ring Items to the prototype cart. The async contract mirrors
 * a future repository adapter while keeping the prototype network-free.
 */
export async function saveDesignToCart(
  selection: PrototypeDesignDraft,
): Promise<SaveDesignToCartResult> {
  const validation = validatePrototypeDraft(selection);
  if (!validation.valid) {
    throw new Error(validation.issues[0] ?? "The design is incomplete.");
  }
  const issue = prototypeCertifiedIssue(selection);
  if (issue) throw new Error(issue);
  return savePrototypeCartSelection(selection);
}
