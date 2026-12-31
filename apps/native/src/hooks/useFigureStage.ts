import { useEffect, useState } from "react";

import type { Sex } from "@repo/common";

import { FIGURE_MEDIA, type FigurePose } from "@src/media/figureMedia";

/** A clip reports that it shows shortly before its first frame is drawn. */
const FIRST_FRAME_MS = 100;
/** A slow phone can finish a clip late, and its last frames barely move. */
const CLIP_END_MARGIN_MS = 100;

/**
 * - `STILL`: only the still of the pose.
 * - `LOADING`: the clip isn't shown yet, so the previous still stays.
 * - `STARTING`: the clip shows, but maybe without its first frame.
 * - `PLAYING`: only the clip.
 */
type Stage = "STILL" | "LOADING" | "STARTING" | "PLAYING";

type FigureState = {
  sex: Sex;
  pose: FigurePose;
  from: FigurePose;
  stage: Stage;
  hasFade: boolean;
};

type FigureStage = {
  /** Null while only the clip shows. */
  visibleStill: FigurePose | null;
  isClipMounted: boolean;
  /** Whether the pose changed without a clip. Next to one, stills must swap. */
  hasFade: boolean;
  showClip: () => void;
  /** Goes straight to the still, for a clip that can't be played. */
  skipClip: () => void;
};

/** Still first, then the clip once, then the next still, without a gap. */
export const useFigureStage = (
  sex: Sex,
  pose: FigurePose,
  isReduceMotionOn: boolean,
): FigureStage => {
  const [state, setState] = useState<FigureState>({
    sex,
    pose,
    from: pose,
    stage: "STILL",
    hasFade: false,
  });
  const { stage } = state;
  const clip = FIGURE_MEDIA[sex].clips[pose];

  if (state.pose !== pose || state.sex !== sex) {
    const hasClip =
      !isReduceMotionOn && state.sex === sex && clip?.from === state.pose;
    setState({
      sex,
      pose,
      from: state.pose,
      stage: hasClip ? "LOADING" : "STILL",
      hasFade: !hasClip && !isReduceMotionOn,
    });
  }

  const durationMs = clip?.durationMs ?? 0;

  useEffect(() => {
    if (stage !== "STARTING" && stage !== "PLAYING") return;
    const timer = setTimeout(
      () =>
        setState((current) => ({
          ...current,
          stage: stage === "STARTING" ? "PLAYING" : "STILL",
        })),
      stage === "STARTING"
        ? FIRST_FRAME_MS
        : durationMs - FIRST_FRAME_MS + CLIP_END_MARGIN_MS,
    );
    return () => clearTimeout(timer);
  }, [stage, pose, sex, durationMs]);

  const setStage = (next: Stage) =>
    setState((current) =>
      current.stage === "LOADING" ? { ...current, stage: next } : current,
    );

  return {
    visibleStill:
      stage === "PLAYING" ? null : stage === "STILL" ? pose : state.from,
    isClipMounted: stage !== "STILL",
    hasFade: state.hasFade,
    showClip: () => setStage("STARTING"),
    skipClip: () => setStage("STILL"),
  };
};
