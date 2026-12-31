import type { AboutYouStep, Sex } from "@repo/common";

import { FIGURE_ASPECT_RATIO, type FigurePose } from "@src/media/figureMedia";
import { spacing } from "@src/theme/tokens";

/** Figures are laid out at this height, then moved and scaled. */
export const FIGURE_HEIGHT = 500;
export const FIGURE_WIDTH = FIGURE_HEIGHT * FIGURE_ASPECT_RATIO;

export const CARD_GAP = 13;
export const CARD_LABEL_HEIGHT = 48;
const CARD_MAX_HEIGHT = 564;
const CARD_MAX_TOP = 32;
/** Above the head and below the feet, inside a card. */
const CARD_MARGIN = 20;

const RULER_MAX_HEIGHT = 500;
const RULER_BOTTOM = 14;

export const FIGURE_POSES: Record<AboutYouStep, FigurePose> = {
  SEX: "front",
  BIRTH_DATE: "front",
  HEIGHT: "side",
  WEIGHT: "scale",
};

/** Where the picture shows the crown and the ground, from 0 to 1. */
const FIGURE_EDGES: Record<FigurePose, { crown: number; ground: number }> = {
  front: { crown: 0.041, ground: 0.953 },
  side: { crown: 0.039, ground: 0.955 },
  scale: { crown: 0.008, ground: 0.973 },
};
const SIDE_CROWN: Record<Sex, number> = { MALE: 0.039, FEMALE: 0.055 };
/** The person's share of the picture's width. */
const BODY_WIDTH = 0.87;

type StepPlacement = {
  maxHeight: number;
  /** From 0 to 1 across the screen. */
  centerX: number;
  marginTop: number;
  marginBottom: number;
};

const STEP_PLACEMENTS: Record<Exclude<AboutYouStep, "SEX">, StepPlacement> = {
  BIRTH_DATE: {
    maxHeight: 462,
    centerX: 0.5,
    marginTop: 18,
    marginBottom: 26,
  },
  HEIGHT: { maxHeight: 503, centerX: 0.374, marginTop: 24, marginBottom: 28 },
  WEIGHT: { maxHeight: 439, centerX: 0.5, marginTop: 18, marginBottom: 14 },
};

export type Size = { width: number; height: number };
export type Placement = { x: number; y: number; scale: number };

/** Both cards fill the space, up to their size on the design. */
export const placeCards = ({ width, height }: Size) => {
  const top = Math.min(CARD_MAX_TOP, height * 0.04);
  return {
    top,
    width: (width - 2 * spacing.screen - CARD_GAP) / 2,
    height: Math.min(CARD_MAX_HEIGHT, height - top),
  };
};

type FigureBox = { centerX: number; groundY: number; height: number };

const getFigureBox = (step: AboutYouStep, sex: Sex, stage: Size): FigureBox => {
  const { crown, ground } = FIGURE_EDGES[FIGURE_POSES[step]];
  const bodyShare = ground - crown;

  if (step === "SEX") {
    const card = placeCards(stage);
    const side = sex === "MALE" ? 0 : 1;
    return {
      centerX: spacing.screen + card.width / 2 + side * (card.width + CARD_GAP),
      groundY: card.top + card.height - CARD_LABEL_HEIGHT - CARD_MARGIN / 2,
      height: Math.min(
        FIGURE_HEIGHT,
        (card.height - CARD_LABEL_HEIGHT - 1.5 * CARD_MARGIN) / bodyShare,
        card.width / BODY_WIDTH / FIGURE_ASPECT_RATIO,
      ),
    };
  }

  const placement = STEP_PLACEMENTS[step];
  return {
    centerX: stage.width * placement.centerX,
    groundY: stage.height - placement.marginBottom,
    height: Math.min(
      placement.maxHeight,
      (stage.height - placement.marginTop - placement.marginBottom) / bodyShare,
    ),
  };
};

/** How far to move and scale a figure that starts in the top left corner. */
export const placeFigure = (
  step: AboutYouStep,
  sex: Sex,
  stage: Size,
): Placement => {
  const { centerX, groundY, height } = getFigureBox(step, sex, stage);
  const { ground } = FIGURE_EDGES[FIGURE_POSES[step]];
  return {
    x: centerX - FIGURE_WIDTH / 2,
    y: groundY - ground * height + height / 2 - FIGURE_HEIGHT / 2,
    scale: height / FIGURE_HEIGHT,
  };
};

/** The ruler, and the line that goes from it to the crown of the figure. */
export const placeRuler = (sex: Sex, stage: Size) => {
  const { centerX, groundY, height } = getFigureBox("HEIGHT", sex, stage);
  const { ground } = FIGURE_EDGES.side;
  const rulerHeight = Math.min(RULER_MAX_HEIGHT, stage.height - RULER_BOTTOM);
  const top = stage.height - RULER_BOTTOM - rulerHeight;
  const crownY = groundY - (ground - SIDE_CROWN[sex]) * height;
  return { top, height: rulerHeight, crownY, lineStartX: centerX - 58 };
};
