import { localShapeGuide } from "./shape-guide.ts";
import { shapeGuidanceResult, type ShapeGuidanceResult, type StudioProviderAdapters } from "./studio-provider-contract.ts";

type LocalGuideResult = ReturnType<typeof localShapeGuide.guide>;
type QuestionKey = NonNullable<LocalGuideResult["question"]>;
const options = (items: readonly string[]) => items.map((value, index) => ({ id: `direction-${index}`, value, label: value }));

function question(guide: LocalGuideResult, refining: boolean) {
  const step: QuestionKey = guide.question ?? "style";
  const hasReference = guide.references.length > 0;
  if (!refining && !guide.motifUndecided && !hasReference && guide.motifs.length === 1 && guide.motifs[0] === "fish") return {
    id: step, attribute: "variation" as const, text: "What kind of fish inspires you?",
    suggested: [...options(["Koi fish", "Betta fish", "Goldfish", "Symbolic fish"]), { id: "unsure", value: "I’m unsure", label: "I’m unsure" }],
    acceptsCustom: true,
  };
  return {
    id: step, attribute: hasReference ? "reference" as const : refining ? "refinement" as const : "silhouette" as const,
    text: refining ? "What should change about this outline?"
      : hasReference ? "Which part of your reference should shape the ring?"
        : guide.novelMotif ? "Which contour or detail should carry that motif?"
          : step === "style" ? "Which silhouette feels closest to your idea?" : "How should this idea take shape around the finger?",
    suggested: [...options(step === "style" ? ["Rounded silhouette", "Angular silhouette", "Twisted band"] :
      ["Wraparound", "Sculptural signet", "Open band"]),
      ...(hasReference ? [{ id: "reference-outline", label: "Use the reference outline", value: "Reference outline" }] : [])],
    acceptsCustom: true,
  };
}

export const originalShapeGuidance = {
  source: "deterministic-local",
  guide(creative: Parameters<typeof localShapeGuide.guide>[0], exploratory: boolean, refinement?: Parameters<typeof localShapeGuide.guide>[2]) {
    const context = localShapeGuide.guide(creative, exploratory, refinement);
    const followUp = question(context, Boolean(refinement));
    const { preferences } = context;
    const deferred = { material: preferences.material || undefined, finish: preferences.finish || undefined,
      gemstone: preferences.stone || undefined, cut: preferences.cut || undefined, setting: preferences.setting || undefined,
      dimensions: preferences.stoneDimensions || undefined, size: preferences.size || undefined,
      placement: preferences.placement || undefined, personalizationMentioned: Boolean(preferences.engraving) };
    const turnId = creative.messages.at(-1)?.id ?? "entry";
    const ready = context.hasIdea && context.ready ? shapeGuidanceResult.safeParse({
      status: "READY", turnId, reply: "Your shape is ready to review.", prompt: context.prompt, deferred,
    }).data : undefined;
    const decision = ready ?? (context.hasIdea ? shapeGuidanceResult.parse({
      status: "NEED_INFO", turnId, reply: followUp.text, questions: [followUp], deferred,
    }) : undefined);
    return { ...context, decision, ready: decision?.status === "READY" };
  },
} as const;

/** A fault/result fixture for the asynchronous official port. It never sends input or starts a generation. */
export function fixtureShapeGuidance(result: ShapeGuidanceResult): NonNullable<StudioProviderAdapters["guidance"]> {
  return { async guide(request, signal) {
    signal.throwIfAborted();
    return shapeGuidanceResult.parse({ ...result, turnId: request.turnId });
  } };
}
