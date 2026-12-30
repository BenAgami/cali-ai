import licenceList from "@src/generated/licences.json";

export type Licence = {
  /** Its place in the list, because a name can appear twice. */
  id: string;
  name: string;
  licence: string;
  textIndex: number;
  /** The package names its licence but doesn't include the text. */
  isStandardText?: boolean;
};

export const LICENCES: Licence[] = licenceList.entries.map((entry, index) => ({
  ...entry,
  id: String(index),
}));

/** Joins lines that were cut to 80 characters, which don't fit on a phone. */
const unwrapLines = (text: string): string =>
  text.replace(/(\S.{45,})\n[ \t]*(?=[A-Za-z"“(])/g, "$1 ");

export const getLicence = (id: string) => {
  const licence = LICENCES.find((entry) => entry.id === id);
  if (!licence) return null;
  return {
    ...licence,
    text: unwrapLines(licenceList.texts[licence.textIndex] ?? ""),
  };
};
