import { useEffect } from "react";
import { BackHandler } from "react-native";
import { useNavigation } from "expo-router";

type StayOnScreenOptions = {
  isActive: boolean;
  /** What Android back does instead. By default, nothing. */
  onBackPress?: () => void;
  /** False on a screen whose iOS swipe is always off, so it stays off. */
  canSwipeBack?: boolean;
};

/** Blocks Android back and the iOS swipe while `isActive`. */
export const useStayOnScreen = ({
  isActive,
  onBackPress,
  canSwipeBack = true,
}: StayOnScreenOptions) => {
  const navigation = useNavigation();

  // `usePreventRemove` would also block the app's own move to another screen.
  useEffect(() => {
    if (!isActive || !canSwipeBack) return;
    navigation.setOptions({ gestureEnabled: false });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [isActive, canSwipeBack, navigation]);

  useEffect(() => {
    if (!isActive) return;
    const backPress = BackHandler.addEventListener("hardwareBackPress", () => {
      onBackPress?.();
      return true;
    });
    return () => backPress.remove();
  }, [isActive, onBackPress]);
};
