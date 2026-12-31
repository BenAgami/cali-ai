import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  type BodyMetricValues,
  type HeightUnit,
  SEXES,
  type WeightUnit,
} from "@repo/common";

import CheckBirthDateSheet from "@src/components/aboutYou/CheckBirthDateSheet";
import HeightStage from "@src/components/aboutYou/HeightStage";
import SexCards from "@src/components/aboutYou/SexCards";
import StageFigure from "@src/components/aboutYou/StageFigure";
import StepTopBar, {
  TOP_BAR_HEIGHT,
} from "@src/components/aboutYou/StepTopBar";
import WhyWeAskSheet from "@src/components/aboutYou/WhyWeAskSheet";
import BirthDateWheels from "@src/components/body/BirthDateWheels";
import BodyNumberInput from "@src/components/body/BodyNumberInput";
import WeightDial, { DIAL_HEIGHT } from "@src/components/body/WeightDial";
import { WHEEL_HEIGHT } from "@src/components/body/Wheel";
import Button from "@src/components/form/Button";
import InlineMessage from "@src/components/form/InlineMessage";
import SegmentedControl, {
  type SegmentOption,
} from "@src/components/SegmentedControl";
import { ABOUT_YOU_TEXT } from "@src/constants/aboutYouMessages";
import { WEIGHT_UNIT_OPTIONS } from "@src/constants/units";
import { useTheme } from "@src/context/ThemeContext";
import { useUnits } from "@src/context/UnitsContext";
import { useAboutYou } from "@src/hooks/useAboutYou";
import { useIsKeyboardVisible } from "@src/hooks/useIsKeyboardVisible";
import { controlSize, spacing, typography } from "@src/theme/tokens";

/** Smaller than this, the page scrolls instead. */
const MIN_STAGE_HEIGHT = 150;
const UNIT_CONTROL_WIDTH = 132;
const MIN_PADDING_BOTTOM = 24;
const TITLE_RISE_MS = 420;
const PICKER_FADE_MS = 380;
/** The dial comes after the figure has started to step on the scale. */
const DIAL_DELAY_MS = 520;

/** Shorter than in Settings, to fit beside the title. */
const SHORT_HEIGHT_UNIT_OPTIONS: SegmentOption<HeightUnit>[] = [
  { value: "cm", label: "cm" },
  { value: "ft", label: "ft" },
];

type AboutYouScreenProps = { savedBodyMetric: BodyMetricValues | null };

const AboutYouScreen: React.FC<AboutYouScreenProps> = ({ savedBodyMetric }) => {
  const { currentTheme, tokens } = useTheme();
  const { heightUnit, weightUnit, chooseHeightUnit, chooseWeightUnit } =
    useUnits();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isKeyboardVisible = useIsKeyboardVisible();
  const aboutYou = useAboutYou(savedBodyMetric);
  const { step, sex, underage } = aboutYou;
  const [isWhyOpen, setIsWhyOpen] = useState(false);

  // The figure gets what the texts and controls leave over. Measured apart
  // from the keyboard, so it doesn't shrink while someone types.
  const [screenHeight, setScreenHeight] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [controlsHeight, setControlsHeight] = useState(0);
  const headerRef = useRef<View>(null);
  const controlsRef = useRef<View>(null);
  // Before the step is painted. `onLayout` is later, and the figure would
  // first move to where the last step left room for it.
  useLayoutEffect(() => {
    headerRef.current?.measure((_x, _y, _width, height) =>
      setHeaderHeight(height),
    );
    controlsRef.current?.measure((_x, _y, _width, height) =>
      setControlsHeight(height),
    );
  }, [step]);
  const isMeasured = screenHeight > 0 && headerHeight > 0 && controlsHeight > 0;
  const paddingBottom = Math.max(
    MIN_PADDING_BOTTOM,
    insets.bottom + spacing.md,
  );
  const pickerHeight =
    step === "BIRTH_DATE" ? WHEEL_HEIGHT : step === "WEIGHT" ? DIAL_HEIGHT : 0;
  const stage = {
    width,
    height: Math.max(
      MIN_STAGE_HEIGHT,
      screenHeight -
        insets.top -
        TOP_BAR_HEIGHT -
        headerHeight -
        pickerHeight -
        controlsHeight -
        paddingBottom,
    ),
  };

  const measure =
    (setHeight: (height: number) => void) =>
    ({ nativeEvent }: LayoutChangeEvent) =>
      setHeight(nativeEvent.layout.height);

  const scrollRef = useRef<ScrollView>(null);
  const titleRef = useRef<Text>(null);
  const isFirstStep = useRef(true);
  useEffect(() => {
    if (isFirstStep.current) {
      isFirstStep.current = false;
      return;
    }
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (!titleRef.current) return;
    AccessibilityInfo.sendAccessibilityEvent(titleRef.current, "focus");
  }, [step]);

  const text = ABOUT_YOU_TEXT[step];
  const hint = aboutYou.isAnswerMissing
    ? (text.missing ?? text.hint)
    : step === "BIRTH_DATE" && aboutYou.age !== null
      ? `You’re ${aboutYou.age}.`
      : text.hint;

  const renderUnitControl = () => {
    if (step !== "HEIGHT" && step !== "WEIGHT") return null;
    return (
      <View style={{ width: UNIT_CONTROL_WIDTH * Math.max(1, fontScale) }}>
        {step === "HEIGHT" ? (
          <SegmentedControl<HeightUnit>
            label="Height unit"
            options={SHORT_HEIGHT_UNIT_OPTIONS}
            value={heightUnit}
            onChange={chooseHeightUnit}
          />
        ) : (
          <SegmentedControl<WeightUnit>
            label="Weight unit"
            options={WEIGHT_UNIT_OPTIONS}
            value={weightUnit}
            onChange={chooseWeightUnit}
          />
        )}
      </View>
    );
  };

  const renderNumber = () => {
    switch (step) {
      case "HEIGHT":
        return (
          <BodyNumberInput
            key="height"
            label="Height"
            value={aboutYou.heightCm}
            unit={heightUnit}
            onChange={aboutYou.changeHeight}
            onUnfinishedChange={aboutYou.markNumberUnfinished}
          />
        );
      case "WEIGHT":
        return (
          <BodyNumberInput
            key="weight"
            label="Weight"
            value={aboutYou.weightKg}
            unit={weightUnit}
            onChange={aboutYou.changeWeight}
            onUnfinishedChange={aboutYou.markNumberUnfinished}
          />
        );
      default:
        return null;
    }
  };

  return (
    <View
      style={[
        styles.fill,
        { backgroundColor: tokens.background, paddingTop: insets.top },
      ]}
      onLayout={measure(setScreenHeight)}
    >
      <StatusBar style={currentTheme === "dark" ? "light" : "dark"} />
      <View
        style={[styles.glow, { experimental_backgroundImage: tokens.pageGlow }]}
        pointerEvents="none"
      />
      <StepTopBar
        stepNumber={aboutYou.stepNumber}
        stepCount={aboutYou.stepCount}
        onBack={aboutYou.canGoBack ? aboutYou.handleBack : undefined}
        onSkip={step === "BIRTH_DATE" ? undefined : aboutYou.handleSkip}
        isDisabled={aboutYou.isBusy}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.fill}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.fill}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <View
            ref={headerRef}
            style={styles.header}
            onLayout={measure(setHeaderHeight)}
          >
            <View style={styles.titleRow}>
              <Animated.View
                key={step}
                style={styles.title}
                entering={FadeInDown.duration(TITLE_RISE_MS)}
              >
                <Text
                  ref={titleRef}
                  style={[typography.pageTitle, { color: tokens.text }]}
                  accessibilityRole="header"
                >
                  {text.title}
                </Text>
              </Animated.View>
              {renderUnitControl()}
            </View>
            <View style={styles.hintRow}>
              <Text
                style={[
                  typography.sheetBody,
                  styles.hint,
                  {
                    color: aboutYou.isAnswerMissing
                      ? tokens.error
                      : tokens.textSecondary,
                  },
                ]}
                accessibilityLiveRegion="polite"
              >
                {hint}
              </Text>
              <Pressable
                style={({ pressed }) => [styles.why, pressed && styles.pressed]}
                onPress={() => setIsWhyOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Why we ask for this"
              >
                <Text
                  style={[
                    typography.link,
                    styles.underlined,
                    { color: tokens.text },
                  ]}
                >
                  Why?
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={{ height: stage.height }}>
            {isMeasured ? (
              <>
                {step === "SEX" ? (
                  <Animated.View
                    style={StyleSheet.absoluteFill}
                    entering={FadeIn.duration(PICKER_FADE_MS)}
                  >
                    <SexCards
                      value={sex}
                      onChange={aboutYou.chooseSex}
                      stage={stage}
                    />
                  </Animated.View>
                ) : null}
                {SEXES.map((figureSex) => (
                  <StageFigure
                    key={figureSex}
                    sex={figureSex}
                    chosenSex={sex}
                    step={step}
                    stage={stage}
                  />
                ))}
                {step === "HEIGHT" ? (
                  <HeightStage
                    sex={sex ?? "MALE"}
                    stage={stage}
                    value={aboutYou.heightCm}
                    unit={heightUnit}
                    onChange={aboutYou.changeHeight}
                  />
                ) : null}
              </>
            ) : null}
          </View>

          {step === "BIRTH_DATE" ? (
            <Animated.View
              style={styles.wheels}
              entering={FadeIn.duration(PICKER_FADE_MS)}
              pointerEvents={aboutYou.isBusy ? "none" : "auto"}
            >
              <BirthDateWheels
                value={aboutYou.birthDate}
                onChange={aboutYou.changeBirthDate}
              />
            </Animated.View>
          ) : null}
          {step === "WEIGHT" ? (
            <Animated.View
              entering={FadeIn.delay(DIAL_DELAY_MS).duration(PICKER_FADE_MS)}
              pointerEvents={aboutYou.isBusy ? "none" : "auto"}
            >
              <WeightDial
                value={aboutYou.weightKg}
                unit={weightUnit}
                onChange={aboutYou.changeWeight}
              />
            </Animated.View>
          ) : null}
        </ScrollView>

        {/* Outside the scroll view, so it stays above the keyboard. */}
        <View style={{ paddingBottom: isKeyboardVisible ? 0 : paddingBottom }}>
          <View
            ref={controlsRef}
            style={styles.controls}
            onLayout={measure(setControlsHeight)}
            pointerEvents={aboutYou.isBusy ? "none" : "auto"}
          >
            {renderNumber()}
            {aboutYou.message ? (
              <InlineMessage
                message={aboutYou.message.text}
                tone={aboutYou.message.tone}
              />
            ) : null}
            <Button
              label={aboutYou.isLastStep ? "Save" : "Continue"}
              loadingLabel="Saving"
              isLoading={aboutYou.pendingAction === "continue"}
              isDimmed={step === "SEX" && sex === null}
              onPress={aboutYou.handleContinue}
            />
          </View>
        </View>
      </KeyboardAvoidingView>

      <WhyWeAskSheet isOpen={isWhyOpen} onClose={() => setIsWhyOpen(false)} />
      <CheckBirthDateSheet
        birthDate={underage.birthDate}
        onChangeDate={underage.cancel}
        onDelete={() => void underage.confirm()}
        isDeleting={underage.isDeleting}
        message={underage.message}
      />
    </View>
  );
};

export default AboutYouScreen;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  glow: { position: "absolute", top: 0, left: 0, right: 0, height: 560 },
  header: { paddingHorizontal: spacing.screen, paddingTop: spacing.sm },
  titleRow: {
    minHeight: controlSize.segmentedControl,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: spacing.md,
  },
  title: { flexShrink: 1 },
  hintRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  hint: { flex: 1 },
  why: {
    minHeight: controlSize.touchTarget,
    marginRight: -spacing.sm,
    paddingHorizontal: spacing.sm,
    justifyContent: "center",
  },
  underlined: { textDecorationLine: "underline" },
  pressed: { opacity: 0.6 },
  wheels: { paddingHorizontal: spacing.screen },
  controls: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: spacing.xl,
  },
});
