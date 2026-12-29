import React, { useEffect, useState } from "react";
import { AppState, StyleSheet } from "react-native";
import { useEventListener } from "expo";
import { useIsFocused } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";

import { AUTH_MEDIA, type PullUpPhase } from "@src/media/authMedia";
import type { ThemeNames } from "@src/theme/colors";

const CUE_CHECK_INTERVAL_SECONDS = 0.1;

type WelcomeVideoProps = {
  theme: ThemeNames;
  onPhaseChange: (phase: PullUpPhase | null) => void;
};

/** Invisible until its first frame is ready, so the poster shows through. */
const WelcomeVideo: React.FC<WelcomeVideoProps> = ({
  theme,
  onPhaseChange,
}) => {
  const isFocused = useIsFocused();
  const [hasFirstFrame, setHasFirstFrame] = useState(false);
  const player = useVideoPlayer(AUTH_MEDIA.pullUpVideo[theme], (created) => {
    created.loop = true;
    created.muted = true;
    created.audioMixingMode = "mixWithOthers";
    created.keepScreenOnWhilePlaying = false;
    created.timeUpdateEventInterval = CUE_CHECK_INTERVAL_SECONDS;
  });

  useEffect(() => {
    if (!isFocused) {
      player.pause();
      return;
    }
    player.play();
    // Android pauses the video in the background, but doesn't resume it.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") player.play();
      if (state === "background") player.pause();
    });
    return () => subscription.remove();
  }, [isFocused, player]);

  useEventListener(player, "timeUpdate", ({ currentTime }) =>
    onPhaseChange(AUTH_MEDIA.getPullUpPhase(currentTime)),
  );

  return (
    <VideoView
      player={player}
      style={[StyleSheet.absoluteFill, !hasFirstFrame && styles.hidden]}
      contentFit="fill"
      nativeControls={false}
      // The default surface can't be faded or drawn under other views.
      surfaceType="textureView"
      onFirstFrameRender={() => setHasFirstFrame(true)}
    />
  );
};

export default WelcomeVideo;

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
});
