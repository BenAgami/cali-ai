import type { ImageSourcePropType } from "react-native";

import type { Sex } from "@repo/common";

import femaleFront from "@assets/figures/female-front.webp";
import femaleScale from "@assets/figures/female-scale.webp";
import femaleSide from "@assets/figures/female-side.webp";
import femaleStepOnScale from "@assets/figures/female-step-on-scale.webp";
import femaleTurn from "@assets/figures/female-turn.webp";
import maleFront from "@assets/figures/male-front.webp";
import maleScale from "@assets/figures/male-scale.webp";
import maleSide from "@assets/figures/male-side.webp";
import maleStepOnScale from "@assets/figures/male-step-on-scale.webp";
import maleTurn from "@assets/figures/male-turn.webp";

/** Facing you, side-on, and standing on a scale. */
export type FigurePose = "front" | "side" | "scale";

type FigureClip = {
  source: ImageSourcePropType;
  from: FigurePose;
  durationMs: number;
};

type FigureMedia = {
  stills: Record<FigurePose, ImageSourcePropType>;
  /** By the pose they end in. Each plays once and matches both stills. */
  clips: Partial<Record<FigurePose, FigureClip>>;
};

const TURN_MS = 1567;
const STEP_ON_SCALE_MS = 2200;

/** Width divided by height, the same for every still and clip. */
export const FIGURE_ASPECT_RATIO = 320 / 880;

/** Microsoft Rocketbox characters, whose notice is on the Licences screen. */
export const FIGURE_MEDIA: Record<Sex, FigureMedia> = {
  MALE: {
    stills: { front: maleFront, side: maleSide, scale: maleScale },
    clips: {
      side: { source: maleTurn, from: "front", durationMs: TURN_MS },
      scale: {
        source: maleStepOnScale,
        from: "side",
        durationMs: STEP_ON_SCALE_MS,
      },
    },
  },
  FEMALE: {
    stills: { front: femaleFront, side: femaleSide, scale: femaleScale },
    clips: {
      side: { source: femaleTurn, from: "front", durationMs: TURN_MS },
      scale: {
        source: femaleStepOnScale,
        from: "side",
        durationMs: STEP_ON_SCALE_MS,
      },
    },
  },
};
