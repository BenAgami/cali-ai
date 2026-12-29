/** A message about a whole form, not about one of its fields. */
export type FormMessage = {
  text: string;
  /** `info` is for news that isn't the user's mistake, such as a failed connection. */
  tone: "error" | "info";
};
