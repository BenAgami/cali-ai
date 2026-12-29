import { useCallback, useRef } from "react";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  TextInput,
} from "react-native";

/** Leaves room for the ring around a focused field. */
const MARGIN = 12;

/**
 * Android scrolls only until the cursor shows, which can leave half of the
 * field hidden. This scrolls until the whole field shows.
 */
export const useRevealFocusedField = () => {
  const scrollRef = useRef<ScrollView>(null);
  const offset = useRef(0);

  const trackOffset = useCallback(
    ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      offset.current = nativeEvent.contentOffset.y;
    },
    [],
  );

  const reveal = useCallback(() => {
    // After Android's own scrolling.
    requestAnimationFrame(() => {
      const field = TextInput.State.currentlyFocusedInput();
      const scroll = scrollRef.current?.getNativeScrollRef();
      if (!field || !scroll) return;
      scroll.measureInWindow((_x, scrollTop, _width, scrollHeight) => {
        field.measureInWindow((_fx, fieldTop, _fWidth, fieldHeight) => {
          const hidden =
            fieldTop + fieldHeight + MARGIN - (scrollTop + scrollHeight);
          if (hidden <= 0) return;
          scrollRef.current?.scrollTo({
            y: offset.current + hidden,
            animated: false,
          });
        });
      });
    });
  }, []);

  return { scrollRef, trackOffset, reveal };
};
