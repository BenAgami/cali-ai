import { useCallback, useEffect, useState } from "react";
import { useWindowDimensions } from "react-native";
import * as ScreenOrientation from "expo-screen-orientation";
import { FORM_CAPTURE_SETUP, type FormAnalysisExercise } from "@repo/common";

/**
 * Turns the screen to the exercise's capture orientation without skewing the
 * camera preview.
 *
 * On Android, vision-camera assumes portrait when the Camera mounts and only
 * picks up later rotation changes. If the screen is already landscape at mount,
 * the preview stays 90° off. So the Camera always mounts in portrait, and the
 * screen is locked to landscape only after the preview starts. Until the
 * window has turned, isOrientationReady is false and record-set.tsx covers the
 * screen.
 */
export const useCaptureOrientation = (exerciseCode: FormAnalysisExercise) => {
  const isLandscape =
    FORM_CAPTURE_SETUP[exerciseCode].orientation === "landscape";
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isOrientationReady = isLandscape
    ? windowWidth > windowHeight
    : windowHeight > windowWidth;

  const [isPreviewStarted, setIsPreviewStarted] = useState(false);
  const onPreviewStarted = useCallback(() => {
    setIsPreviewStarted(true);
  }, []);
  useEffect(() => {
    if (isPreviewStarted && isLandscape) {
      void ScreenOrientation.lockAsync(
        ScreenOrientation.OrientationLock.LANDSCAPE,
      );
    }
  }, [isPreviewStarted, isLandscape]);
  useEffect(
    () => () => {
      void ScreenOrientation.lockAsync(
        ScreenOrientation.OrientationLock.PORTRAIT_UP,
      );
    },
    [],
  );

  return { isOrientationReady, onPreviewStarted };
};
