const directory = "/showcase/atelier/architecture";
const backgrounds = (name: string) => ({
  light: `${directory}/${name}_light.webp`,
  dark: `${directory}/${name}_dark.webp`,
});

export const STUDIO_BACKGROUNDS = {
  entry: backgrounds("B_entry"),
  guiding: backgrounds("B_guiding"),
  ready: backgrounds("B_ready"),
  prompt: backgrounds("B_prompt"),
  workbench: backgrounds("A_material"),
} as const;

export type StudioSceneName = keyof typeof STUDIO_BACKGROUNDS;
