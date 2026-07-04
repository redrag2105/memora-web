/**
 * BioRing design tokens — aligned with mobile `src/constants/theme.ts`
 * Use Tailwind classes (`ring-primary`, `text-main`, …) or these constants for SVG/inline styles.
 */
export const BIORING_THEME = {
  ringPrimary: "#1A3642",
  ringSecondary: "#0C1F27",
  ringAccent: "#B69B7A",
  ringBackground: "#F8F7F5",
  ringSurface: "#FFFFFF",
  textMain: "#1E2328",
  textBody: "#4A525A",
  textMuted: "#8C939A",
  textInverse: "#FFFFFF",
  btnPrimaryBg: "#B69B7A",
  btnPrimaryHover: "#A08768",
  btnDisabledBg: "#EAE7E1",
  btnDisabledText: "#A8A39C",
  borderLight: "#E6E4E0",
  statusError: "#A85A54",
  statusSuccess: "#4A6B5C",
  studioBackground: "#F6F4EF",
} as const;

export type BioringTheme = typeof BIORING_THEME;
