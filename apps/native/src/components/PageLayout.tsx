import React, { useRef } from "react";
import {
  Animated,
  FlatList,
  type ListRenderItem,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import TopBarFade from "@src/components/TopBarFade";
import { useTheme } from "@src/context/ThemeContext";
import { controlSize, spacing, typography } from "@src/theme/tokens";

const GLOW_HEIGHT = 520;
const PADDING_BOTTOM = 32;

type PageLayoutProps<Item> = {
  title: string;
  /** Without it, the page has no back button. */
  onBack?: () => void;
  /** Below the title. */
  children?: React.ReactNode;
  /** Rows below the children, for a list too long to draw at once. */
  list?: {
    data: readonly Item[];
    renderItem: ListRenderItem<Item>;
    keyExtractor: (item: Item) => string;
  };
};

/** A page with a large title that scrolls away. */
const PageLayout = <Item,>({
  title,
  onBack,
  children,
  list,
}: PageLayoutProps<Item>) => {
  const { currentTheme, tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;
  const backTop = insets.top + spacing.sm;
  const barHeight = onBack ? backTop + controlSize.touchTarget : insets.top;

  const scrollProps = {
    contentContainerStyle: {
      paddingTop: barHeight + (onBack ? spacing.md : spacing.xl),
      paddingBottom: insets.bottom + PADDING_BOTTOM,
      paddingHorizontal: spacing.screen,
    },
    onScroll: Animated.event(
      [{ nativeEvent: { contentOffset: { y: scrollY } } }],
      // A plain list can't take a native event.
      { useNativeDriver: false },
    ),
  };
  const header = (
    <>
      <Text
        style={[typography.pageTitle, styles.title, { color: tokens.text }]}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {children}
    </>
  );

  return (
    <View style={[styles.fill, { backgroundColor: tokens.background }]}>
      <StatusBar style={currentTheme === "dark" ? "light" : "dark"} />
      <View
        style={[styles.glow, { experimental_backgroundImage: tokens.pageGlow }]}
        pointerEvents="none"
      />
      {list ? (
        <FlatList {...scrollProps} {...list} ListHeaderComponent={header} />
      ) : (
        <ScrollView {...scrollProps}>{header}</ScrollView>
      )}
      <TopBarFade scrollY={scrollY} height={barHeight} />

      {onBack ? (
        <Pressable
          style={({ pressed }) => [
            styles.back,
            { top: backTop },
            Platform.OS === "ios" && { backgroundColor: tokens.subtleFill },
            pressed && styles.pressed,
          ]}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons
            name={Platform.OS === "ios" ? "chevron-back" : "arrow-back"}
            size={22}
            color={tokens.text}
          />
        </Pressable>
      ) : null}
    </View>
  );
};

export default PageLayout;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  glow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: GLOW_HEIGHT,
  },
  /** The padding is where Android draws a "g" when system text is largest. */
  title: { paddingBottom: 6, marginBottom: -6 },
  back: {
    position: "absolute",
    left: 16,
    width: controlSize.touchTarget,
    height: controlSize.touchTarget,
    borderRadius: controlSize.touchTarget / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.8 },
});
