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
    // On the first screen of a nested stack, the swipe belongs to the parent.
    const setCanSwipe = (gestureEnabled: boolean) => {
      navigation.setOptions({ gestureEnabled });
      navigation.getParent()?.setOptions({ gestureEnabled });
    };
    setCanSwipe(false);
    return () => setCanSwipe(true);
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
