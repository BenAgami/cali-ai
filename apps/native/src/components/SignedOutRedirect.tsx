import React from "react";
import { Redirect } from "expo-router";

import { useAuth } from "@src/context/AuthContext";

/** Where a user without a session starts. */
const SignedOutRedirect: React.FC = () => {
  const { hasSignedInBefore } = useAuth();

  return (
    <Redirect href={hasSignedInBefore ? "/(auth)/login" : "/(auth)/welcome"} />
  );
};

export default SignedOutRedirect;
