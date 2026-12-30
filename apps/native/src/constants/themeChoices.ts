import type { ThemeChoice } from "@src/context/ThemeContext";

export const THEME_CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: "phone", label: "Same as phone" },
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
];
