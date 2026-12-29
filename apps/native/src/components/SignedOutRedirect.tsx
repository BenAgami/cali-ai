import React from "react";
import { Redirect } from "expo-router";

/** Where a user without a session starts. */
const SignedOutRedirect: React.FC = () => <Redirect href="/(auth)/welcome" />;

export default SignedOutRedirect;
