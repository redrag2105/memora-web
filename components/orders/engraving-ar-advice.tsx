const advice = {
  CHANGE_STYLE: "Try a different engraving style to improve scanning.",
  CHOOSE_ANOTHER_SEGMENT: "Try a different three-second segment to improve scanning.",
  ENLARGE: "Try a larger engraving within the available size range.",
  CHOOSE_ANOTHER_VERSION: "Ask Memora about a different fingerprint artwork if scanning matters to you.",
};

export function EngravingArAdvice({ suggestion }: { suggestion?: keyof typeof advice }) {
  if (!suggestion) return null;
  return <p role="status" className="border-l border-ring-accent pl-3 text-sm leading-relaxed text-customer-muted">
    This engraving may be difficult to scan with WebAR. {advice[suggestion]}
  </p>;
}
