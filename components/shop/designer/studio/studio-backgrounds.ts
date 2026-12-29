const directory = "/showcase/atelier/architecture";
const backgrounds = (name: string) => ({
  light: `${directory}/${name}_light.webp`,
  dark: `${directory}/${name}_dark.webp`,
});

export const STUDIO_BACKGROUNDS = {
  dialogue: backgrounds("B_guiding"),
  workbench: backgrounds("A_material"),
} as const;

export type StudioSceneName = keyof typeof STUDIO_BACKGROUNDS;
