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

type ThemeContextType = {
  currentTheme: ThemeNames;
  toggleTheme: () => void | Promise<void>;
  colors: ThemeColors;
  /** The colors of the new design. Screens built before it use `colors`. */
  tokens: ColorTokens;
};

const ThemeContext = createContext<ThemeContextType>({
  currentTheme: "light",
  toggleTheme: () => {},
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
          "theme",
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

  const toggleTheme = async () => {
    const newTheme: ThemeNames = theme === "light" ? "dark" : "light";
    setChosenTheme(newTheme);
    try {
      await AsyncStorage.setItem("theme", newTheme);
    } catch (e) {
      console.warn("[ThemeContext] Failed to persist theme to storage", e);
    }
  };

  const colors: ThemeColors = themes[theme];

  return (
    <ThemeContext.Provider
      value={{
        currentTheme: theme,
        toggleTheme,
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
