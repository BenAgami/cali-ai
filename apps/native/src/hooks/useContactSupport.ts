import { useState } from "react";
import { Linking } from "react-native";

import { SUPPORT_EMAIL } from "@src/constants/support";

/** Opens an email to support, and says when the phone has no app for it. */
export const useContactSupport = () => {
  const [hasMailAppFailed, setHasMailAppFailed] = useState(false);

  const contactSupport = () => {
    Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() =>
      setHasMailAppFailed(true),
    );
  };

  return { contactSupport, hasMailAppFailed };
};
