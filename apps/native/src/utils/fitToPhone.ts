import { Platform } from "react-native";

/** The height of the phones that the auth screens were drawn for. */
const DESIGN_HEIGHT = Platform.OS === "ios" ? 852 : 892;

/** Moves something from its place on the design up on a shorter phone. */
export const fitToPhone = (designTop: number, phoneHeight: number): number =>
  designTop * Math.min(1, phoneHeight / DESIGN_HEIGHT);
