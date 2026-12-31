import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import AboutYouScreen from "@src/components/aboutYou/AboutYouScreen";
import { useTheme } from "@src/context/ThemeContext";
import { useProfile } from "@src/hooks/queries/useProfile";

/** Waits for the profile, which says whether height and weight are saved. */
const AboutYouRoute: React.FC = () => {
  const { tokens } = useTheme();
  const { data: profile, isPending, failureCount } = useProfile();
  const isLoading = isPending && failureCount === 0;
  /** Stays true, because loading again must not close the steps. */
  const [hasOpened, setHasOpened] = useState(!isLoading);

  if (!isLoading && !hasOpened) setHasOpened(true);

  if (!hasOpened) {
    return (
      <View style={[styles.loading, { backgroundColor: tokens.background }]}>
        <ActivityIndicator color={tokens.text} />
      </View>
    );
  }

  return <AboutYouScreen savedBodyMetric={profile?.bodyMetric ?? null} />;
};

export default AboutYouRoute;

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
});
