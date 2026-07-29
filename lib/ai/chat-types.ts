/** Types aligned with docs/knowledge-chat-fe-integration.md */

export type ChatSource = {
  documentId?: string;
  source?: string;
  page?: number;
  chunkIndex?: number;
  score?: number;
  contentPreview?: string;
};

export type SuggestedProduct = {
  id: string;
  name: string;
  price?: number;
  material?: string;
  style?: string;
  purpose?: string;
  stoneName?: string;
  stoneColor?: string;
  imageUrl?: string;
  tags?: string[];
  reason?: string;
  description?: string;
};

export type SuggestedPackage = {
  id: string;
  name: string;
  price?: number;
  description?: string;
  includedServices?: string[];
  estimatedDays?: number;
  warranty?: string;
};

export type ClarificationOption = {
  label: string;
  value: string;
};

export type ClarificationData = {
  field: string;
  question: string;
  inputType: "chips" | "slider";
  options?: ClarificationOption[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
};

export type ChatQueryBody = {
  question: string;
  chatSessionId?: string;
  documentIds?: string[];
};

export type ChatQueryResponse = {
  messageId: string;
  sessionId: string;
  type: string;
  intent: string;
  answer: string;
  sources: ChatSource[];
  suggestedProducts: SuggestedProduct[];
  suggestedPackages: SuggestedPackage[];
  missingFields: string[];
  productFilters: Record<string, unknown>;
  shouldAskClarifyingQuestion: boolean;
  clarificationData: ClarificationData | null;
  /** When BE has enough info (no missing fields) but still returns 0 products. */
  suggestionChips: QuickChip[];
};

export type ChatHistoryMessage = {
  id: string;
  sessionId: string;
  role: "user" | "assistant" | string;
  content: string;
  intent?: string | null;
  type?: string | null;
  sources?: ChatSource[];
  suggestedProducts?: SuggestedProduct[];
  createdAt: string;
};

export type QuickChip = {
  label: string;
  question: string;
};

export type StarterItem = {
  id: string;
  label: string;
  question: string;
};

export type StarterGroup = {
  id: string;
  title: string;
  items: StarterItem[];
};

export type ChatUiCopy = {
  version: number;
  starters: StarterGroup[];
  clarificationChipsByMissingField: Record<string, QuickChip[]>;
  emptyProductChips: QuickChip[];
  intentLabels: Record<string, string>;
};

/** Local UI message after mapping a live /query response */
export type ChatUiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  intent?: string;
  type?: string;
  sources?: ChatSource[];
  suggestedProducts?: SuggestedProduct[];
  suggestedPackages?: SuggestedPackage[];
  missingFields?: string[];
  shouldAskClarifyingQuestion?: boolean;
  clarificationData?: ClarificationData | null;
  productFilters?: Record<string, unknown>;
  createdAt: string;
};
