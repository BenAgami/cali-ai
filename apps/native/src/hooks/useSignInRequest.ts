import { useEffect, useState } from "react";
import { BackHandler } from "react-native";
import { useNavigation } from "expo-router";

/**
 * Shared by all the sign-in screens, so only one sign-in runs at a time. Set at
 * once, unlike state, so a double tap can't start two.
 */
let isSignInRunning = false;

/** Runs a sign-in, and keeps the user on the screen until it ends. */
export const useSignInRequest = () => {
  const navigation = useNavigation();
  const [isBusy, setIsBusy] = useState(false);

  // `usePreventRemove` would also block the move into the app after signing in.
  useEffect(() => {
    if (!isBusy) return;
    navigation.setOptions({ gestureEnabled: false });
    const backPress = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => {
      navigation.setOptions({ gestureEnabled: true });
      backPress.remove();
    };
  }, [isBusy, navigation]);

  const runSignIn = async (signIn: () => Promise<void>) => {
    if (isSignInRunning) return;
    isSignInRunning = true;
    setIsBusy(true);
    try {
      await signIn();
    } finally {
      isSignInRunning = false;
      setIsBusy(false);
    }
  };

  return { isBusy, runSignIn };
};
