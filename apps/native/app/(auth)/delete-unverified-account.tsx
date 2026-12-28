import React from "react";

import { Redirect } from "expo-router";

import DeleteAccountForm from "@src/components/DeleteAccountForm";
import { useAuth } from "@src/context/AuthContext";

/**
 * `(main)/delete-account` for unverified users, whom that layout sends away.
 * The name differs because route groups aren't part of the URL.
 */
const DeleteUnverifiedAccountScreen: React.FC = () => {
  const { token, isLoading } = useAuth();

  if (isLoading) return null;
  if (!token) return <Redirect href="/(auth)/login" />;

  return <DeleteAccountForm />;
};

export default DeleteUnverifiedAccountScreen;
