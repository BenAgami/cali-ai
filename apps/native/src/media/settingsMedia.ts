import plancheAthlete from "@assets/settings/planche-athlete.webp";
import standingAthlete from "@assets/settings/standing-athlete.webp";

/** Named by where they are shown, so a picture can change without its screen. */
export const SETTINGS_MEDIA = {
  /** See-through, cut off below the waist. */
  themePreviewAthlete: { source: standingAthlete, aspectRatio: 450 / 540 },
  /** See-through, with the tracked joints drawn in. */
  workoutPreviewAthlete: { source: plancheAthlete, aspectRatio: 1250 / 680 },
};
