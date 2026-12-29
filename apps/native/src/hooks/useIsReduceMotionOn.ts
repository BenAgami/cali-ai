import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

/** Follows the phone's "reduce motion" setting, also while the app is open. */
export const useIsReduceMotionOn = (): boolean => {
  const wasOnAtLaunch = useReducedMotion();
  const [isOn, setIsOn] = useState(wasOnAtLaunch);

  useEffect(() => {
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setIsOn,
    );
    void AccessibilityInfo.isReduceMotionEnabled().then(setIsOn);
    return () => subscription.remove();
  }, []);

  return isOn;
};
