import { useEffect, useState } from "react";
import { Keyboard } from "react-native";

export const useIsKeyboardVisible = (): boolean => {
  const [isVisible, setIsVisible] = useState(() => Keyboard.isVisible());

  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", () =>
      setIsVisible(true),
    );
    const hidden = Keyboard.addListener("keyboardDidHide", () =>
      setIsVisible(false),
    );
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  return isVisible;
};
