import type { ConsultationActionCode, ConsultationCandidate } from "./account-consultation.ts";
import { accountSignInHref } from "./account-destination.ts";
import { storeContactLink, type StoreContact } from "./ui/storefront-links.ts";

export function consultationActionHref(code: ConsultationActionCode, audience: "guest" | "account", contact?: StoreContact) {
  const guest = audience === "guest" ? "?view=guest" : "";
  if (code === "CONTACT_STORE") return contact && storeContactLink(contact)?.href;
  const routes: Record<Exclude<ConsultationActionCode, "CONTACT_STORE">, string> = {
    BROWSE_CATALOG: "/collection",
    CONFIGURE_RING: "/collection",
    VIEW_ORDERS: `/order-status${guest}`,
    CREATE_AFTER_SALES_CLAIM: `/order-status${guest}`,
    VIEW_CLAIMS: `/account/claims${guest}`,
    SIGN_IN: accountSignInHref("/consultation?view=account"),
  };
  return routes[code];
}

export function consultationStudioHref({ templateId, priceFromVariantId }: ConsultationCandidate) {
  const path = `/design/${templateId}`;
  return priceFromVariantId ? `${path}?${new URLSearchParams({ variant: priceFromVariantId })}` : path;
}

const occasion = {
  en: ["I’m choosing a gift.", "It’s for an anniversary.", "It’s for everyday wear."],
  vi: ["Tôi muốn chọn nhẫn làm quà.", "Tôi chọn nhẫn cho dịp kỷ niệm.", "Tôi muốn nhẫn để đeo hằng ngày."],
};
const budget = {
  en: ["My budget is under 5 million VND.", "My budget is 5–10 million VND.", "I’m flexible on budget."],
  vi: ["Ngân sách của tôi dưới 5 triệu.", "Ngân sách của tôi từ 5 đến 10 triệu.", "Tôi linh hoạt về ngân sách."],
};
const broaden = {
  en: ["Show me options in other metals.", "Show me options without gemstones."],
  vi: ["Gợi ý thêm các chất liệu khác.", "Gợi ý mẫu nhẫn không đính đá."],
};

export function consultationQuickReplies({ clarification, answer, intent, hasRings }: {
  clarification: string | null; answer: string; intent?: string; hasRings: boolean;
}) {
  const value = (clarification || answer).toLowerCase();
  const language = /[ăâđêôơưàáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ\u1ea0-\u1ef9]/u.test(value) ? "vi" : "en";
  if (!clarification) return intent === "recommend_ring" && !hasRings ? broaden[language] : [];
  const asksOccasion = /\b(occasion|purpose)\b|dịp|mục đích/iu.test(clarification);
  const asksBudget = /\b(budget|spend|price range)\b|ngân sách|tầm giá|khoảng giá/iu.test(clarification);
  if (asksOccasion && asksBudget) return language === "vi" ? [
    "Tôi chọn quà kỷ niệm, ngân sách khoảng 5–10 triệu.",
    "Tôi muốn nhẫn đeo hằng ngày, ngân sách dưới 5 triệu.",
  ] : ["It’s an anniversary gift. My budget is 5–10 million VND.", "It’s for everyday wear. My budget is under 5 million VND."];
  return asksOccasion ? occasion[language] : asksBudget ? budget[language] : [];
}
