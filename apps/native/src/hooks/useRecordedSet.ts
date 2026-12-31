import { useCallback, useEffect, useRef, useState } from "react";
import Constants from "expo-constants";
import { randomUUID } from "expo-crypto";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import {
  useCameraDevice,
  useCameraFormat,
  useCameraPermission,
} from "react-native-vision-camera";
import { StatusCodes } from "http-status-codes";
import {
  API_ERROR_CODES,
  buildPoseCapturePayload,
  CAPTURE_LIMITS,
  evaluateSetEnd,
  evaluateSetup,
  exitEdgeOf,
  FORM_CAPTURE_SETUP,
  SETUP_WINDOW_FRAMES,
  type CreateRecordedSetValues,
  type FormAnalysisExercise,
  type PoseCapturePayload,
  type PoseFrame,
  type SetupCheckResult,
  type SetupIssue,
} from "@repo/common";

import { ApiError, recordedSetsApi } from "@src/api";
import {
  SETUP_ISSUE_MESSAGES,
  SPOKEN_ISSUE_MESSAGES,
  UPLOAD_ERROR_MESSAGES,
  WRONG_ANGLE_PULL_UP_MESSAGE,
  type UploadErrorCode,
} from "@src/constants/recordingMessages";
import { useAnalysisTracker } from "@src/context/AnalysisTrackerContext";
import { useWorkoutSettings } from "@src/context/WorkoutSettingsContext";
import { useCaptureOrientation } from "@src/hooks/useCaptureOrientation";
import { useSpokenCues } from "@src/hooks/useSpokenCues";
import { POSE_MODEL_NAME, type CameraPosition } from "@src/pose/types";
import { usePoseSource } from "@src/pose/usePoseSource";
import { markRecordedSetDone } from "@src/state/recordedSetStore";

type Stage =
  | "setup"
  | "countdown"
  | "recording"
  | "uploading"
  | "uploadError"
  | "submitted";

export type RecordedSetPhase = Stage | "permission";

const AUTO_STOP_SEC = 175;
const RECORDING_TARGET_FPS = 15;

// Above the camera's ~30 fps on purpose: lower values drop frames (15 gives ~12).
const POSE_SOURCE_TARGET_FPS = 60;
const SETUP_EVAL_INTERVAL_MS = 250;
const FRAME_STALE_MS = 1000;
const EXIT_EDGE_HINT_MS = 5000;
const WINDOW_FRAMES = SETUP_WINDOW_FRAMES * 2;
const SECOND_MS = 1000;
/** Keep 90% of the capture interval so ~33 ms frames thin cleanly to 15 fps. */
const MIN_FRAME_GAP_SEC = (1 / RECORDING_TARGET_FPS) * 0.9;
const SENSOR_ASPECT_RATIO = 4 / 3;
/** Ranked filters: hold ~30 fps, then 4:3, then a modest resolution, since
 * formats otherwise default to the largest, too heavy for an RGB frame processor. */
const CAMERA_FORMAT_FILTERS = [
  { fps: 30 },
  { videoAspectRatio: SENSOR_ASPECT_RATIO },
  { videoResolution: { width: 1280, height: 960 } },
];
const KEEP_AWAKE_TAG = "recorded-set";

/**
 * Landmarks are unmirrored, but the front preview is mirrored, so a body cut
 * off at the left of the landmark frame is cut off at the right of the screen.
 */
const toScreenIssue = (
  issue: SetupIssue,
  cameraPosition: CameraPosition,
): SetupIssue => {
  if (cameraPosition === "front") {
    if (issue === "CLIPPED_LEFT") return "CLIPPED_RIGHT";
    if (issue === "CLIPPED_RIGHT") return "CLIPPED_LEFT";
  }
  return issue;
};

const setupIssueMessage = (
  messages: Record<SetupIssue, string>,
  issue: SetupIssue | null,
  exerciseCode: FormAnalysisExercise,
  cameraPosition: CameraPosition,
): string | null => {
  if (issue === null) return null;
  if (issue === "WRONG_ANGLE" && exerciseCode === "pull_up") {
    return WRONG_ANGLE_PULL_UP_MESSAGE;
  }
  return messages[toScreenIssue(issue, cameraPosition)];
};

const NOT_READY: SetupCheckResult = { isReady: false, issue: "NOT_DETECTED" };

const LIMIT_UPLOAD_ERRORS: Partial<Record<string, UploadErrorCode>> = {
  [API_ERROR_CODES.DAILY_ANALYSIS_LIMIT_REACHED]: "DAILY_LIMIT",
  [API_ERROR_CODES.DAILY_RETRY_LIMIT_REACHED]: "DAILY_RETRY_LIMIT",
};

const toUploadErrorCode = (error: unknown): UploadErrorCode => {
  if (
    error instanceof ApiError &&
    error.status === Number(StatusCodes.TOO_MANY_REQUESTS) &&
    error.code !== undefined
  ) {
    return LIMIT_UPLOAD_ERRORS[error.code] ?? "UPLOAD_FAILED";
  }
  return "UPLOAD_FAILED";
};

const isNotFoundError = (error: unknown): boolean =>
  error instanceof ApiError && error.status === Number(StatusCodes.NOT_FOUND);

const createRecordedSetForSet = async (input: CreateRecordedSetValues) => {
  try {
    return await recordedSetsApi.create(input);
  } catch (error) {
    if (
      input.workoutRunId !== undefined &&
      error instanceof ApiError &&
      error.status === Number(StatusCodes.CONFLICT) &&
      error.code === API_ERROR_CODES.WORKOUT_RUN_COMPLETED
    ) {
      return recordedSetsApi.create({ ...input, workoutRunId: undefined });
    }
    throw error;
  }
};

const submitOrRestart = async (
  recordedSetId: number,
  payload: PoseCapturePayload,
) => {
  try {
    return await recordedSetsApi.submitCapture(recordedSetId, payload);
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === Number(StatusCodes.CONFLICT) &&
      error.code === API_ERROR_CODES.ANALYSIS_FAILED
    ) {
      return recordedSetsApi.retryAnalysis(recordedSetId);
    }
    throw error;
  }
};

interface UseRecordedSetParams {
  workoutPlanId: number | null;
  workoutRunId: number | null;
  setNumber: number | null;
  exerciseCode: FormAnalysisExercise;
  exerciseDisplayName: string;
  source: "execute" | "standalone";
  onSubmitted: () => void;
}

export const useRecordedSet = (params: UseRecordedSetParams) => {
  const {
    workoutPlanId,
    workoutRunId,
    setNumber,
    exerciseCode,
    exerciseDisplayName,
    source,
    onSubmitted,
  } = params;
  const { track } = useAnalysisTracker();
  const { voice, countdown, startingCamera } = useWorkoutSettings();
  const countdownSecs = Number(countdown);
  const { hasPermission, requestPermission } = useCameraPermission();
  const [cameraPosition, setCameraPosition] =
    useState<CameraPosition>(startingCamera);
  const device = useCameraDevice(cameraPosition);
  const format = useCameraFormat(device, CAMERA_FORMAT_FILTERS);
  const isPortrait =
    FORM_CAPTURE_SETUP[exerciseCode].orientation === "portrait";

  const [stage, setStage] = useState<Stage>("setup");
  const [setupResult, setSetupResult] = useState<SetupCheckResult>(NOT_READY);
  const [countdownSecondsLeft, setCountdownSecondsLeft] =
    useState(countdownSecs);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [uploadErrorCode, setUploadErrorCode] =
    useState<UploadErrorCode | null>(null);

  const phase: RecordedSetPhase =
    stage === "setup" && !hasPermission ? "permission" : stage;
  const isPoseActive =
    phase === "setup" || phase === "countdown" || phase === "recording";

  const phaseRef = useRef<RecordedSetPhase>(phase);
  phaseRef.current = phase;
  const isRecordingRef = useRef(false);
  const onSubmittedRef = useRef(onSubmitted);
  onSubmittedRef.current = onSubmitted;
  const latestFrameRef = useRef<PoseFrame | null>(null);
  const windowRef = useRef<PoseFrame[]>([]);
  const bufferRef = useRef<PoseFrame[]>([]);
  const lastKeptSecRef = useRef(Number.NEGATIVE_INFINITY);
  const lastFrameAtRef = useRef(0);
  const aspectRatioRef = useRef(
    isPortrait ? 1 / SENSOR_ASPECT_RATIO : SENSOR_ASPECT_RATIO,
  );
  const payloadRef = useRef<PoseCapturePayload | null>(null);
  const recordedSetIdRef = useRef<number | null>(null);
  const clientRequestIdRef = useRef<string | null>(null);
  const recordingStartedAtRef = useRef(0);

  const onFrame = useCallback((frame: PoseFrame) => {
    latestFrameRef.current = frame;
    lastFrameAtRef.current = Date.now();
    if (frame.timestampSec - lastKeptSecRef.current < MIN_FRAME_GAP_SEC) {
      return;
    }
    lastKeptSecRef.current = frame.timestampSec;
    const recent = windowRef.current;
    recent.push(frame);
    if (recent.length > WINDOW_FRAMES) recent.shift();
    if (
      phaseRef.current === "recording" &&
      bufferRef.current.length < CAPTURE_LIMITS.maxFrames
    ) {
      bufferRef.current.push(frame);
    }
  }, []);

  const pose = usePoseSource({
    isActive: isPoseActive,
    cameraPosition,
    isPortrait,
    targetFps: POSE_SOURCE_TARGET_FPS,
    onFrame,
  });
  const { info: poseInfo } = pose;
  if (poseInfo) aspectRatioRef.current = poseInfo.aspectRatio;

  const { isOrientationReady, onPreviewStarted } =
    useCaptureOrientation(exerciseCode);

  const isAwake =
    phase === "setup" ||
    phase === "countdown" ||
    phase === "recording" ||
    phase === "uploading";
  useEffect(() => {
    if (!isAwake) return;
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [isAwake]);

  const isChecking = phase === "setup" || phase === "countdown";
  useEffect(() => {
    if (!isChecking) return;
    const timer = setInterval(() => {
      const now = Date.now();
      const isStale = now - lastFrameAtRef.current > FRAME_STALE_MS;
      const lastFrame = windowRef.current[windowRef.current.length - 1];
      const result = isStale
        ? {
            isReady: false,
            issue:
              (lastFrame &&
                now - lastFrameAtRef.current < EXIT_EDGE_HINT_MS &&
                exitEdgeOf(lastFrame)) ||
              "NOT_DETECTED",
          }
        : evaluateSetup({
            frames: windowRef.current,
            exerciseCode,
            aspectRatio: aspectRatioRef.current,
            lumaMean: null,
          });
      setSetupResult((previous) =>
        previous.isReady === result.isReady && previous.issue === result.issue
          ? previous
          : result,
      );
    }, SETUP_EVAL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isChecking, exerciseCode]);

  const isPlacementReady = setupResult.isReady;

  useEffect(() => {
    if (phase === "setup" && isPlacementReady) {
      setCountdownSecondsLeft(countdownSecs);
      setStage("countdown");
    } else if (phase === "countdown" && !isPlacementReady) {
      setStage("setup");
    }
  }, [phase, isPlacementReady, countdownSecs]);

  useEffect(() => {
    if (phase !== "countdown") return;
    const timer = setInterval(() => {
      setCountdownSecondsLeft((seconds) => Math.max(0, seconds - 1));
    }, SECOND_MS);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "countdown" || countdownSecondsLeft > 0) return;
    bufferRef.current = [];
    payloadRef.current = null;
    isRecordingRef.current = true;
    recordingStartedAtRef.current = Date.now();
    setElapsedSec(0);
    setSetupResult(NOT_READY);
    setStage("recording");
  }, [phase, countdownSecondsLeft]);

  const runUpload = useCallback(async () => {
    const payload = payloadRef.current;
    if (!payload) return;
    setUploadErrorCode(null);
    setStage("uploading");
    const createSet = async () =>
      (
        await createRecordedSetForSet({
          exerciseCode,
          workoutPlanId: workoutPlanId ?? undefined,
          workoutRunId: workoutRunId ?? undefined,
          setNumber: setNumber ?? undefined,
          clientRequestId: clientRequestIdRef.current ?? undefined,
        })
      ).id;
    try {
      const savedId = recordedSetIdRef.current;
      recordedSetIdRef.current = savedId ?? (await createSet());
      const accepted = await submitOrRestart(
        recordedSetIdRef.current,
        payload,
      ).catch(async (error: unknown) => {
        if (savedId === null || !isNotFoundError(error)) throw error;
        recordedSetIdRef.current = await createSet();
        return submitOrRestart(recordedSetIdRef.current, payload);
      });
      const recordedSetId = recordedSetIdRef.current;
      track({
        recordedSetId,
        jobId: accepted.jobId,
        workoutPlanId,
        setNumber,
        exerciseCode,
        exerciseDisplayName,
      });
      if (
        source === "execute" &&
        workoutPlanId !== null &&
        setNumber !== null
      ) {
        markRecordedSetDone({ workoutPlanId, setNumber });
      }
      payloadRef.current = null;
      setStage("submitted");
      onSubmittedRef.current();
    } catch (error) {
      if (isNotFoundError(error)) {
        recordedSetIdRef.current = null;
      }
      setUploadErrorCode(toUploadErrorCode(error));
      setStage("uploadError");
    }
  }, [
    exerciseCode,
    exerciseDisplayName,
    setNumber,
    source,
    track,
    workoutPlanId,
    workoutRunId,
  ]);

  const finish = useCallback(
    (keepCount?: number) => {
      if (!isRecordingRef.current) return;
      isRecordingRef.current = false;
      const recorded = bufferRef.current;
      const frames =
        keepCount === undefined ? recorded : recorded.slice(0, keepCount);
      bufferRef.current = [];
      if (frames.length === 0) {
        setStage("setup");
        return;
      }
      clientRequestIdRef.current = randomUUID();
      payloadRef.current = buildPoseCapturePayload(frames, {
        poseModelName: poseInfo?.poseModelName ?? POSE_MODEL_NAME,
        poseModelVersion: poseInfo?.poseModelVersion ?? "unknown",
        aspectRatio: aspectRatioRef.current,
        cameraView: FORM_CAPTURE_SETUP[exerciseCode].cameraView,
        appVersion: Constants.expoConfig?.version,
      });
      void runUpload();
    },
    [exerciseCode, poseInfo, runUpload],
  );
  const stop = useCallback(() => {
    finish();
  }, [finish]);

  const [stopsInSecs, setStopsInSecs] = useState<number | null>(null);
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    if (phase !== "recording") return;
    const timer = setInterval(() => {
      const seconds = Math.floor(
        (Date.now() - recordingStartedAtRef.current) / SECOND_MS,
      );
      setElapsedSec(seconds);
      const lastFrame = latestFrameRef.current;
      const verdict = evaluateSetEnd({
        frames: bufferRef.current,
        exerciseCode,
        nowSec: lastFrame
          ? lastFrame.timestampSec +
            (Date.now() - lastFrameAtRef.current) / SECOND_MS
          : undefined,
      });
      setStopsInSecs(verdict.isOver ? null : verdict.stopsInSecs);
      if (verdict.isOver) finishRef.current(verdict.keepCount);
      else if (seconds >= AUTO_STOP_SEC) finishRef.current();
    }, SECOND_MS);
    return () => {
      clearInterval(timer);
      setStopsInSecs(null);
    };
  }, [phase, exerciseCode]);

  const retryUpload = useCallback(() => {
    void runUpload();
  }, [runUpload]);

  const discard = useCallback(() => {
    payloadRef.current = null;
    recordedSetIdRef.current = null;
    clientRequestIdRef.current = null;
    bufferRef.current = [];
    isRecordingRef.current = false;
    setUploadErrorCode(null);
    setStage("setup");
  }, []);

  const toggleCamera = useCallback(() => {
    windowRef.current = [];
    lastKeptSecRef.current = Number.NEGATIVE_INFINITY;
    setSetupResult(NOT_READY);
    setCameraPosition((position) => (position === "front" ? "back" : "front"));
  }, []);

  const setupIssue = setupResult.issue;
  const setupMessage = setupIssueMessage(
    SETUP_ISSUE_MESSAGES,
    setupIssue,
    exerciseCode,
    cameraPosition,
  );
  useSpokenCues({
    isVoiceOn: voice === "on",
    phase,
    guidance: setupIssueMessage(
      SPOKEN_ISSUE_MESSAGES,
      setupIssue,
      exerciseCode,
      cameraPosition,
    ),
    countdownSecondsLeft,
    stopsInSecs,
  });

  const isUploadRetryable = uploadErrorCode === "UPLOAD_FAILED";

  return {
    phase,
    requestPermission,
    device,
    format,
    isOrientationReady,
    onPreviewStarted,
    cameraPosition,
    toggleCamera,
    frameProcessor: pose.frameProcessor,
    onOutputOrientationChanged: pose.onOutputOrientationChanged,
    setupIssue,
    setupMessage,
    isPlacementReady,
    countdownSecondsLeft,
    elapsedSec,
    stop,
    discard,
    uploadError:
      uploadErrorCode === null ? null : UPLOAD_ERROR_MESSAGES[uploadErrorCode],
    isUploadRetryable,
    retryUpload,
  };
};
