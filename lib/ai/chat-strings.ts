import type {
  ChatUiCopy,
  ChatQueryResponse,
  ClarificationData,
  QuickChip,
} from "@/lib/ai/chat-types";
import copyJson from "@/lib/ai/chat-ui-strings.json";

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

/**
 * When BE sends `clarificationData` with chips, convert to QuickChip[].
 * Otherwise fall back to FE-side `clarificationChipsByMissingField`.
 */
export function chipsFromClarificationData(
  cd: ClarificationData,
): QuickChip[] {
  if (cd.inputType !== "chips" || !cd.options?.length) return [];
  return cd.options.map((o) => ({ label: o.label, question: o.value }));
}

export function resolveQuickChips(
  res: Pick<
    ChatQueryResponse,
    | "shouldAskClarifyingQuestion"
    | "type"
    | "intent"
    | "missingFields"
    | "suggestedProducts"
    | "clarificationData"
  >,
  copy: ChatUiCopy = chatUiCopy,
): QuickChip[] {
  const needClarify =
    res.shouldAskClarifyingQuestion === true || res.type === "clarification";

  if (needClarify) {
    if (res.clarificationData?.inputType === "chips") {
      const beChips = chipsFromClarificationData(res.clarificationData);
      if (beChips.length) return beChips;
    }
    const fromFields = chipsFromMissingFields(res.missingFields ?? [], copy);
    return fromFields.length > 0 ? fromFields : fallbackClarificationChips(copy);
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
