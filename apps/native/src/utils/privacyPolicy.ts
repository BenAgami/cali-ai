import { Linking } from "react-native";

import { PRIVACY_POLICY_URL } from "@src/constants/support";

export const canShowPrivacyPolicy = PRIVACY_POLICY_URL !== null || __DEV__;

export const openPrivacyPolicy = () => {
  if (PRIVACY_POLICY_URL) void Linking.openURL(PRIVACY_POLICY_URL);
};
