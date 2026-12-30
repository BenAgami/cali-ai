import React from "react";

import DeleteAccountScreen from "@src/components/auth/DeleteAccountScreen";
import SignedOutRedirect from "@src/components/SignedOutRedirect";
import { useAuth } from "@src/context/AuthContext";

/** Unverified users can't open `(main)/delete-account`. */
const DeleteUnverifiedAccountScreen: React.FC = () => {
  const { token, isLoading } = useAuth();

  if (isLoading) return null;
  if (!token) return <SignedOutRedirect />;

  return <DeleteAccountScreen origin="verify-email" />;
};

export default DeleteUnverifiedAccountScreen;
