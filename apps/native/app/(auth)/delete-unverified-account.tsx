import React from "react";
import { Redirect } from "expo-router";

import DeleteAccountForm from "@src/components/DeleteAccountForm";
import { useAuth } from "@src/context/AuthContext";

/** `/delete-account` is in the main layout, which needs a verified email. */
const DeleteUnverifiedAccountScreen: React.FC = () => {
  const { token } = useAuth();

  if (!token) return <Redirect href="/(auth)/login" />;

  return <DeleteAccountForm />;
};

export default DeleteUnverifiedAccountScreen;
