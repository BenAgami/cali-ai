import { type RefObject, useCallback, useRef } from "react";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  TextInput,
  type View,
} from "react-native";

/** Leaves room for the ring around a focused field. */
const MARGIN = 12;

/** A field with help below it, which should show while the user types. */
export type FieldWithHelp = {
  input: RefObject<TextInput | null>;
  /** Holds the label, the field and the help, with no padding below. */
  container: RefObject<View | null>;
};

type RevealOptions = {
  /** The height of the bar that covers the top of the scroll view. */
  coveredTop: number;
  fieldWithHelp?: FieldWithHelp;
};

/**
 * Android scrolls only until the cursor shows, which can leave half of the
 * field hidden. This scrolls until the whole field shows, and its help too. If
 * they don't fit with the label, the label makes room.
 */
export const useRevealFocusedField = ({
  coveredTop,
  fieldWithHelp,
}: RevealOptions) => {
  const helpInput = fieldWithHelp?.input;
  const helpContainer = fieldWithHelp?.container;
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
        const toHidden = (top: number, height: number) =>
          top + height - (scrollTop + scrollHeight);
        const scrollBy = (distance: number) => {
          if (distance <= 0) return;
          scrollRef.current?.scrollTo({
            y: offset.current + distance,
            animated: false,
          });
        };

        field.measureInWindow((_fx, fieldTop, _fWidth, fieldHeight) => {
          const hiddenField = toHidden(fieldTop, fieldHeight) + MARGIN;
          const container = helpInput?.current?.isFocused()
            ? helpContainer?.current
            : null;
          if (!container) {
            scrollBy(hiddenField);
            return;
          }
          container.measureInWindow((_cx, top, _cWidth, height) => {
            const hiddenHelp = toHidden(top, height);
            const aboveLabel = top - scrollTop - coveredTop;
            const aboveField = fieldTop - scrollTop - coveredTop + MARGIN;
            scrollBy(
              Math.max(
                hiddenField,
                Math.min(hiddenHelp + MARGIN, aboveLabel),
                Math.min(hiddenHelp, aboveField),
              ),
            );
          });
        });
      });
    });
  }, [coveredTop, helpContainer, helpInput]);

  return { scrollRef, trackOffset, reveal };
};
