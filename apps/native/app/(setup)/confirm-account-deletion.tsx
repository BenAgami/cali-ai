import React from "react";

import DeleteAccountScreen from "@src/components/auth/DeleteAccountScreen";

/** `(main)/delete-account` would lead back to About you. */
const ConfirmAccountDeletionScreen: React.FC = () => (
  <DeleteAccountScreen origin="about-you" />
);

export default ConfirmAccountDeletionScreen;
