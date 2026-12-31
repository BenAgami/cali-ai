import type { TextStyle } from "react-native";

import type { ThemeNames } from "./colors";

export type ColorTokens = {
  background: string;
  /** `background` at zero opacity, so a fade to it doesn't pass through gray. */
  backgroundTransparent: string;
  text: string;
  textSecondary: string;
  textPlaceholder: string;
  accent: string;
  onAccent: string;
  accentButtonShadow: string;
  danger: string;
  onDanger: string;
  secondaryButton: string;
  secondaryButtonBorder: string;
  disabledButton: string;
  onDisabledButton: string;
  backButton: string;
  backButtonShadow: string;
  field: string;
  fieldBorder: string;
  fieldFocus: string;
  fieldFocusGlow: string;
  error: string;
  errorMessage: string;
  onErrorMessage: string;
  infoMessage: string;
  onInfoMessage: string;
  line: string;
  card: string;
  /** Divides the rows of a card. */
  hairline: string;
  /** A light fill for controls, on the background or on a card. */
  subtleFill: string;
  /** On a fill in the `text` color, such as the selected segment. */
  onText: string;
  selectedRing: string;
  scrim: string;
  sheetShadow: string;
  /** Lights the top of a page. */
  pageGlow: string;
  /** Lights the athlete on During a workout. */
  previewGlow: string;
  /** The marks of a ruler or dial. */
  minorMark: string;
  majorMark: string;
  /** Around the accent line that points at the chosen mark. */
  pointerOutline: string;
  /** A large card to choose, such as Male or Female. */
  choiceCard: string;
  choiceCardBorder: string;
  selectedChoiceCard: string;
  /** The empty circle of a choice. */
  choiceCircle: string;
  progressTrack: string;
  /** Lights the ground under the 3D figure. */
  floorGlow: string;
};

export const colorTokens: Record<ThemeNames, ColorTokens> = {
  dark: {
    background: "#0F1012",
    backgroundTransparent: "#0F101200",
    text: "#F4F5F6",
    textSecondary: "#B9BDC4",
    textPlaceholder: "#989EA7",
    accent: "#FFB938",
    onAccent: "#17130A",
    accentButtonShadow:
      "inset 0 1.5px 0 rgba(255,255,255,0.6), inset 0 -12px 18px rgba(120,60,0,0.20), 0 10px 30px rgba(255,185,56,0.14)",
    danger: "#D13A34",
    onDanger: "#FFFFFF",
    secondaryButton: "#131314",
    secondaryButtonBorder: "#5C6068",
    disabledButton: "#2A2D31",
    onDisabledButton: "#A3A9B2",
    backButton: "#26292D",
    backButtonShadow: "0 1px 2px rgba(0,0,0,0.25)",
    field: "#1B1D20",
    fieldBorder: "#6F757E",
    fieldFocus: "#FFB938",
    fieldFocusGlow: "0 0 0 4px rgba(255,185,56,0.22)",
    error: "#FF9B8F",
    errorMessage: "#2B1715",
    onErrorMessage: "#FFC2BA",
    infoMessage: "#24272B",
    onInfoMessage: "#E3E6EA",
    line: "#4A4F57",
    card: "#1B1D20",
    hairline: "rgba(255,255,255,0.08)",
    subtleFill: "rgba(255,255,255,0.10)",
    onText: "#14161A",
    selectedRing: "#FFB938",
    scrim: "rgba(8,9,10,0.66)",
    sheetShadow: "0 -20px 50px rgba(0,0,0,0.30)",
    pageGlow:
      "radial-gradient(75% 70% at 50% 0%, rgba(255,250,240,0.16), rgba(255,250,240,0.05) 45%, rgba(255,250,240,0) 100%)",
    previewGlow:
      "radial-gradient(60% 75% at 74% 32%, rgba(255,250,240,0.24), rgba(255,250,240,0.05) 60%, rgba(255,250,240,0) 100%)",
    minorMark: "#747982",
    majorMark: "#D5D8DC",
    pointerOutline: "rgba(23,19,10,0.55)",
    choiceCard: "rgba(255,255,255,0.05)",
    choiceCardBorder: "rgba(255,255,255,0.22)",
    selectedChoiceCard: "rgba(255,185,56,0.13)",
    choiceCircle: "rgba(255,255,255,0.45)",
    progressTrack: "rgba(255,255,255,0.20)",
    floorGlow:
      "radial-gradient(50% 50% at 50% 50%, rgba(255,250,240,0.17), rgba(255,250,240,0))",
  },
  light: {
    background: "#E4E8EB",
    backgroundTransparent: "#E4E8EB00",
    text: "#14161A",
    textSecondary: "#4A515B",
    textPlaceholder: "#646B75",
    accent: "#FFB938",
    onAccent: "#17130A",
    accentButtonShadow:
      "inset 0 1.5px 0 rgba(255,255,255,0.75), inset 0 -12px 18px rgba(150,80,0,0.16), 0 1px 2px rgba(60,40,0,0.35), 0 10px 22px rgba(120,76,0,0.16)",
    danger: "#B3261E",
    onDanger: "#FFFFFF",
    secondaryButton: "#FFFFFF",
    secondaryButtonBorder: "#8A9099",
    disabledButton: "#CDD2D8",
    onDisabledButton: "#535A64",
    backButton: "#FFFFFF",
    backButtonShadow: "0 1px 2px rgba(0,0,0,0.25)",
    field: "#FFFFFF",
    fieldBorder: "#7A818B",
    fieldFocus: "#14161A",
    fieldFocusGlow: "0 0 0 4px rgba(255,185,56,0.55)",
    error: "#B3261E",
    errorMessage: "#FBE4E1",
    onErrorMessage: "#8C1D18",
    infoMessage: "#D3D8DD",
    onInfoMessage: "#22262C",
    line: "#A9B0B9",
    card: "#F6F8F9",
    hairline: "rgba(20,22,26,0.10)",
    subtleFill: "rgba(20,22,26,0.08)",
    onText: "#F4F5F6",
    selectedRing: "#A86400",
    scrim: "rgba(8,9,10,0.66)",
    sheetShadow: "0 -20px 50px rgba(0,0,0,0.30)",
    pageGlow:
      "radial-gradient(90% 80% at 40% 0%, rgba(255,255,255,0.95), rgba(255,255,255,0) 100%)",
    previewGlow:
      "radial-gradient(60% 75% at 74% 32%, #FFFFFF, rgba(255,255,255,0) 100%)",
    minorMark: "#7E858F",
    majorMark: "#2B2F36",
    pointerOutline: "rgba(23,19,10,0.9)",
    choiceCard: "rgba(255,255,255,0.45)",
    choiceCardBorder: "rgba(20,22,26,0.20)",
    selectedChoiceCard: "rgba(255,185,56,0.20)",
    choiceCircle: "rgba(20,22,26,0.45)",
    progressTrack: "rgba(20,22,26,0.18)",
    floorGlow:
      "radial-gradient(50% 50% at 50% 50%, rgba(255,255,255,0.75), rgba(255,255,255,0))",
  },
};

/** Behind the athlete on each option of Appearance, the same in both themes. */
export const themePreviews = {
  phone: "linear-gradient(115deg, #17181A 50%, #E4E8EB 50.2%)",
  dark: "radial-gradient(90% 60% at 50% 30%, #3A3B3D, #0F1012)",
  light: "radial-gradient(90% 60% at 50% 30%, #FFFFFF, #DCE1E5)",
} as const;

/**
 * Hides text that still has to take up space. React Native on Android treats
 * fully transparent as "no color set" and would draw the default color.
 */
export const INVISIBLE_TEXT = "#00000001";

export const spacing = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 14,
  xl: 16,
  screen: 24,
} as const;

export const radius = {
  message: 14,
  backButton: 14,
  codeSlot: 15,
  field: 16,
  button: 18,
  segment: 13,
  segmentedControl: 16,
  themePreview: 22,
  card: 24,
  workoutPreview: 28,
  sheet: 32,
} as const;

export const controlSize = {
  touchTarget: 44,
  field: 54,
  button: 56,
  codeSlot: 62,
  segmentedControl: 48,
  stepIcon: 52,
  wheelRow: 44,
  sheetAction: 60,
  row: 56,
  rowWithDetail: 66,
} as const;

/**
 * Each weight is its own family, named after its file. Don't add `fontWeight`:
 * before Android 9, only normal and bold work within one family.
 */
const regular = { fontFamily: "InstrumentSans-Regular" } as const;
const medium = { fontFamily: "InstrumentSans-Medium" } as const;
const semiBold = { fontFamily: "InstrumentSans-SemiBold" } as const;

export const typography = {
  display: { ...semiBold, fontSize: 48, lineHeight: 49, letterSpacing: -1.92 },
  /** For iPhones, whose design is narrower. */
  displayCompact: {
    ...semiBold,
    fontSize: 46,
    lineHeight: 47,
    letterSpacing: -1.84,
  },
  title: { ...semiBold, fontSize: 36, lineHeight: 40, letterSpacing: -1.26 },
  /** Taller than the 44 of the design, where Android would cut off the "g". */
  successTitle: {
    ...semiBold,
    fontSize: 42,
    lineHeight: 52,
    letterSpacing: -1.68,
  },
  pageTitle: {
    ...semiBold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1.44,
  },
  sheetTitle: {
    ...semiBold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.78,
  },
  sectionTitle: {
    ...semiBold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  stepTitle: {
    ...semiBold,
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.42,
  },
  rowTitle: { ...semiBold, fontSize: 17, lineHeight: 22, letterSpacing: -0.17 },
  rowValue: { ...regular, fontSize: 17, lineHeight: 22 },
  rowDetail: { ...regular, fontSize: 15, lineHeight: 20 },
  sheetBody: { ...regular, fontSize: 16, lineHeight: 22 },
  segment: { ...semiBold, fontSize: 16, lineHeight: 22 },
  previewLabel: {
    ...semiBold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.3,
  },
  brand: { ...semiBold, fontSize: 20, lineHeight: 24, letterSpacing: -0.4 },
  body: { ...regular, fontSize: 17, lineHeight: 24 },
  bodyStrong: { ...semiBold, fontSize: 17, lineHeight: 24 },
  /** Has no line height, which would misplace the text in an iOS input. */
  input: { ...regular, fontSize: 17 },
  button: { ...semiBold, fontSize: 17, lineHeight: 24 },
  buttonSecondary: { ...medium, fontSize: 17, lineHeight: 24 },
  link: { ...semiBold, fontSize: 16, lineHeight: 24 },
  linkContext: { ...regular, fontSize: 16, lineHeight: 24 },
  fieldAction: { ...semiBold, fontSize: 15, lineHeight: 20 },
  label: { ...medium, fontSize: 15, lineHeight: 20 },
  message: { ...regular, fontSize: 15, lineHeight: 20 },
  fieldError: { ...regular, fontSize: 14, lineHeight: 18 },
  legal: { ...regular, fontSize: 14, lineHeight: 20 },
  cue: { ...medium, fontSize: 14, lineHeight: 20 },
  caption: { ...regular, fontSize: 13, lineHeight: 18 },
  captionStrong: { ...semiBold, fontSize: 13, lineHeight: 18 },
  countdown: {
    ...semiBold,
    fontSize: 64,
    lineHeight: 64,
    letterSpacing: -3.2,
    fontVariant: ["tabular-nums"],
  },
  code: { ...semiBold, fontSize: 26, lineHeight: 32 },
  wheelRow: {
    ...semiBold,
    fontSize: 26,
    lineHeight: 34,
    letterSpacing: -0.78,
    fontVariant: ["tabular-nums"],
  },
  /** Has no line height, for the same reason as `input`. */
  measurement: {
    ...semiBold,
    fontSize: 58,
    letterSpacing: -2.32,
    fontVariant: ["tabular-nums"],
  },
  measurementUnit: { ...medium, fontSize: 20, lineHeight: 26 },
} as const satisfies Record<string, TextStyle>;
