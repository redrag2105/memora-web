import type {
  ChatUiCopy,
  ChatQueryResponse,
  QuickChip,
} from "@/lib/ai/chat-types";
import copyJson from "@/lib/ai/chat-ui-copy.json";

export const chatUiCopy = copyJson as ChatUiCopy;

export function chipsFromMissingFields(
  missingFields: string[],
  copy: ChatUiCopy = chatUiCopy,
): QuickChip[] {
  const chips: QuickChip[] = [];
  const map = copy.clarificationChipsByMissingField;
  for (const key of missingFields) {
    if (map[key]?.length) chips.push(...map[key]);
  }
  return chips;
}

/** Fallback chips when BE asks to clarify but missingFields is empty/unknown. */
export function fallbackClarificationChips(
  copy: ChatUiCopy = chatUiCopy,
): QuickChip[] {
  const keys = ["purpose", "budgetMax", "style"] as const;
  const chips: QuickChip[] = [];
  for (const key of keys) {
    const group = copy.clarificationChipsByMissingField[key];
    if (group?.[0]) chips.push(group[0]);
  }
  return chips;
}

export function resolveQuickChips(
  res: Pick<
    ChatQueryResponse,
    | "shouldAskClarifyingQuestion"
    | "type"
    | "intent"
    | "missingFields"
    | "suggestedProducts"
  >,
  copy: ChatUiCopy = chatUiCopy,
): QuickChip[] {
  const needClarify =
    res.shouldAskClarifyingQuestion === true || res.type === "clarification";

  if (needClarify) {
    const fromFields = chipsFromMissingFields(res.missingFields ?? [], copy);
    return fromFields.length > 0 ? fromFields : fallbackClarificationChips(copy);
  }

  const isRing =
    res.intent === "RING_RECOMMENDATION" || res.type === "ring_recommendation";
  const noProducts = (res.suggestedProducts?.length ?? 0) === 0;

  if (isRing && noProducts) {
    return copy.emptyProductChips;
  }

  return [];
}

export function intentLabel(
  intent: string | undefined,
  copy: ChatUiCopy = chatUiCopy,
): string | undefined {
  if (!intent) return undefined;
  return copy.intentLabels[intent] ?? intent;
}
