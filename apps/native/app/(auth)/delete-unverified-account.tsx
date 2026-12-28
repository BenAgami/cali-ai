import React from "react";

import { Redirect } from "expo-router";

import DeleteAccountForm from "@src/components/DeleteAccountForm";
import { useAuth } from "@src/context/AuthContext";

/** Unverified users can't open `(main)/delete-account`. */
const DeleteUnverifiedAccountScreen: React.FC = () => {
  const { token, isLoading } = useAuth();

  if (isLoading) return null;
  if (!token) return <Redirect href="/(auth)/login" />;

  return <DeleteAccountForm />;
};

export default DeleteUnverifiedAccountScreen;
