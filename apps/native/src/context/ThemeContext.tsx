import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { themes, type ThemeNames, type ThemeColors } from "../theme/colors";
import { colorTokens, type ColorTokens } from "../theme/tokens";

export type ThemeChoice = "phone" | ThemeNames;

const THEME_KEY = "theme";

type ThemeContextType = {
  currentTheme: ThemeNames;
  themeChoice: ThemeChoice;
  chooseTheme: (choice: ThemeChoice) => Promise<void>;
  colors: ThemeColors;
  /** The colors of the new design. Screens built before it use `colors`. */
  tokens: ColorTokens;
};

const ThemeContext = createContext<ThemeContextType>({
  currentTheme: "light",
  themeChoice: "phone",
  chooseTheme: async () => {},
  colors: themes.light,
  tokens: colorTokens.light,
});

const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [chosenTheme, setChosenTheme] = useState<ThemeNames | null>(null);
  const phoneTheme: ThemeNames = useColorScheme() === "dark" ? "dark" : "light";
  const theme = chosenTheme ?? phoneTheme;

  useEffect(() => {
    const getTheme = async () => {
      try {
        const savedTheme = (await AsyncStorage.getItem(
          THEME_KEY,
        )) as ThemeNames | null;

        if (savedTheme && themes[savedTheme]) {
          setChosenTheme(savedTheme);
        }
      } catch (e) {
        console.warn("[ThemeContext] Failed to load theme from storage", e);
      }
    };
    void getTheme();
  }, []);

  const chooseTheme = async (choice: ThemeChoice) => {
    setChosenTheme(choice === "phone" ? null : choice);
    try {
      if (choice === "phone") await AsyncStorage.removeItem(THEME_KEY);
      else await AsyncStorage.setItem(THEME_KEY, choice);
    } catch (e) {
      console.warn("[ThemeContext] Failed to persist theme to storage", e);
    }
  };

  const colors: ThemeColors = themes[theme];

  return (
    <ThemeContext.Provider
      value={{
        currentTheme: theme,
        themeChoice: chosenTheme ?? "phone",
        chooseTheme,
        colors,
        tokens: colorTokens[theme],
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};

export default ThemeProvider;
