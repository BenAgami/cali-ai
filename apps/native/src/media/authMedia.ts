import type { ImageSourcePropType } from "react-native";

import fallDark from "@assets/auth/fall-dark.webp";
import fallLight from "@assets/auth/fall-light.webp";
import fallSmallDark from "@assets/auth/fallsm-dark.webp";
import fallSmallLight from "@assets/auth/fallsm-light.webp";
import fullHangDark from "@assets/auth/full-hang-dark.webp";
import fullHangLight from "@assets/auth/full-hang-light.webp";
import poseHangDark from "@assets/auth/pose-hang-dark.webp";
import poseHangLight from "@assets/auth/pose-hang-light.webp";
import poseLowDark from "@assets/auth/pose-low-dark.webp";
import poseLowLight from "@assets/auth/pose-low-light.webp";
import poseMidDark from "@assets/auth/pose-mid-dark.webp";
import poseMidLight from "@assets/auth/pose-mid-light.webp";
import pullUpDark from "@assets/auth/pull-up-dark.mp4";
import pullUpLight from "@assets/auth/pull-up-light.mp4";
import topDark from "@assets/auth/top-dark.webp";
import topLight from "@assets/auth/top-light.webp";

import type { ThemeNames } from "@src/theme/colors";

export type AuthPicture = {
  sources: Record<ThemeNames, ImageSourcePropType>;
  /** Width divided by height. */
  aspectRatio: number;
  /** Moves the picture down, or up when negative. */
  offsetY?: number;
};

const TALL = 824 / 1040;
const SHORT = 824 / 720;

const top: AuthPicture = {
  sources: { dark: topDark, light: topLight },
  aspectRatio: TALL,
};
const poseMid: AuthPicture = {
  sources: { dark: poseMidDark, light: poseMidLight },
  aspectRatio: SHORT,
};

/** Named by where they are shown, so a picture can change without its screen. */
export const AUTH_MEDIA = {
  pullUpVideo: { dark: pullUpDark, light: pullUpLight } satisfies Record<
    ThemeNames,
    number
  >,
  pictures: {
    /** Matches the first frame of the video. */
    welcomePoster: {
      sources: { dark: fullHangDark, light: fullHangLight },
      aspectRatio: TALL,
    },
    /** Replaces the video when "reduce motion" is on. */
    welcomeStill: top,
    login: { ...top, offsetY: -14 },
    register: {
      sources: { dark: poseLowDark, light: poseLowLight },
      aspectRatio: SHORT,
    },
    verifyEmail: poseMid,
    requestPasswordReset: {
      sources: { dark: poseHangDark, light: poseHangLight },
      aspectRatio: SHORT,
    },
    confirmPasswordReset: poseMid,
    success: top,
    deleteAccount: {
      sources: { dark: fallDark, light: fallLight },
      aspectRatio: TALL,
    },
    deleteAccountCode: {
      sources: { dark: fallSmallDark, light: fallSmallLight },
      aspectRatio: TALL,
    },
  } satisfies Record<string, AuthPicture>,
};
