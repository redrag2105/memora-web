import { showroomCampaign } from "./showroom-campaign";

export const collectionPresentation = {
  aurelia: { line: "A warmth that stays.", portrait: "A familiar warmth, shaped into something distinctly yours." },
  nocturne: { line: "Sculpted in light.", portrait: "Clean profiles bring light and shadow into sharp relief." },
  "rose-memory": { line: "A softer expression.", portrait: "Gentle curves lend a softer rhythm to the everyday." },
  lavender: { line: "A study in soft light.", portrait: "An editorial study in pale light and open silhouettes." },
} as const;

export function collectionCopy(id: string) {
  return Object.hasOwn(collectionPresentation, id)
    ? collectionPresentation[id as keyof typeof collectionPresentation]
    : undefined;
}

export const collectionPortraits = showroomCampaign.map((piece) => ({
  ...piece,
  poster: `/showcase/cabinet/${piece.slug}.webp`,
}));

export const anthologyCopy = {
  aurelia: {
    description: "Rounded profiles and polished surfaces give familiar forms a warmth that feels at home on the hand.",
    preference: "Classic silhouettes with a personal detail.",
    occasions: "Anniversaries and everyday keepsakes.",
  },
  nocturne: {
    description: "Crisp planes catch the light along a sculptural edge, bringing depth to the quietest details.",
    preference: "Clean lines and architectural profiles.",
    occasions: "Milestones and everyday wear.",
  },
  "rose-memory": {
    description: "Open silhouettes and flowing curves give the collection its gentle rhythm, with space for the smallest details.",
    preference: "Soft contours and an expressive profile.",
    occasions: "Celebrations and thoughtful gifts.",
  },
} as const;

export function collectionAnchor(id: string) {
  return id === "rose-memory" ? "roseraie" : id;
}
