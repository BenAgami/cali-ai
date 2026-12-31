import { useRef, useState } from "react";
import { Keyboard } from "react-native";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";

import {
  API_ERROR_CODES,
  type BodyMetricInput,
  type BodyMetricValues,
  calculateAge,
  getAboutYouSteps,
  getStartingBirthDate,
  getTypicalHeightAndWeight,
  type Sex,
  updateProfileSchema,
} from "@repo/common";

import { NO_RESPONSE_STATUS } from "@src/api";
import { CONNECTION_FAILED_MESSAGE } from "@src/constants/authMessages";
import { GENERIC_ERROR_MESSAGE } from "@src/constants/messages";
import {
  type BirthDateAndSex,
  useSaveBirthDateAndSex,
} from "@src/hooks/mutations/useSaveBirthDateAndSex";
import { useSaveBodyMetrics } from "@src/hooks/mutations/useSaveBodyMetrics";
import { usePendingAction } from "@src/hooks/usePendingAction";
import { useStayOnScreen } from "@src/hooks/useStayOnScreen";
import { useUnderageDeletion } from "@src/hooks/useUnderageDeletion";
import type { FormMessage } from "@src/types/form";
import { hasCode, hasStatus } from "@src/utils/apiErrors";

/** A double tap on Continue must not also answer the next step. */
const DOUBLE_TAP_MS = 400;

const toSaveMessage = (error: unknown): FormMessage =>
  hasStatus(error, NO_RESPONSE_STATUS)
    ? CONNECTION_FAILED_MESSAGE
    : { text: GENERIC_ERROR_MESSAGE, tone: "error" };

/** The steps of About you, what was answered, and when it is saved. */
export const useAboutYou = (savedBodyMetric: BodyMetricValues | null) => {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const saveBirthDateAndSex = useSaveBirthDateAndSex();
  const saveBodyMetrics = useSaveBodyMetrics();
  const underage = useUnderageDeletion();
  const { pendingAction, runAction } = usePendingAction<"continue" | "skip">();
  const isBusy = pendingAction !== null;

  const [now] = useState(() => new Date());
  // Saving on the way must not change the steps.
  const [steps] = useState(() => getAboutYouSteps(savedBodyMetric));
  const [stepIndex, setStepIndex] = useState(0);
  const step = steps[stepIndex] ?? "SEX";
  const isLastStep = stepIndex === steps.length - 1;

  const [sex, setSex] = useState<Sex | null>(null);
  const [birthDate, setBirthDate] = useState(() => getStartingBirthDate(now));
  const [isBirthDateSet, setIsBirthDateSet] = useState(false);
  /** Null while the picker still shows the typical value. */
  const [pickedHeightCm, setPickedHeightCm] = useState<number | null>(null);
  const [pickedWeightKg, setPickedWeightKg] = useState<number | null>(null);
  /** What Continue confirmed and Skip left out. Saved after the last step. */
  const [measurements, setMeasurements] = useState<BodyMetricInput>({});

  const [isAnswerMissing, setIsAnswerMissing] = useState(false);
  const [message, setMessage] = useState<FormMessage | null>(null);
  const savedAnswers = useRef<BirthDateAndSex | null>(null);
  const hasUnfinishedNumber = useRef(false);
  const lastMoveAt = useRef(0);

  const age = calculateAge(birthDate, now);
  const typical = getTypicalHeightAndWeight(sex, age);
  const heightCm = pickedHeightCm ?? typical.heightCm;
  const weightKg = pickedWeightKg ?? typical.weightKg;

  const clearMessages = () => {
    setIsAnswerMissing(false);
    setMessage(null);
  };

  const moveTo = (index: number) => {
    lastMoveAt.current = Date.now();
    hasUnfinishedNumber.current = false;
    clearMessages();
    setStepIndex(index);
  };

  const leave = () => {
    if (returnTo?.startsWith("/")) router.replace(returnTo);
    else if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const saveAndContinue = () =>
    runAction("continue", async () => {
      const answers = { birthDate, sex };
      const isSaved =
        savedAnswers.current?.birthDate === birthDate &&
        savedAnswers.current.sex === sex;
      if (!isSaved) {
        const parsed = updateProfileSchema.safeParse(answers);
        if (!parsed.success) {
          const text = parsed.error.issues[0]?.message ?? GENERIC_ERROR_MESSAGE;
          setMessage({ text, tone: "error" });
          return;
        }
        try {
          await saveBirthDateAndSex.mutateAsync(answers);
        } catch (err) {
          if (hasCode(err, API_ERROR_CODES.BELOW_MINIMUM_AGE)) {
            underage.ask(birthDate);
          } else {
            setMessage(toSaveMessage(err));
          }
          return;
        }
        savedAnswers.current = answers;
      }
      if (isLastStep) leave();
      else moveTo(stepIndex + 1);
    });

  const finishMeasurement = async (
    action: "continue" | "skip",
    next: BodyMetricInput,
  ) => {
    setMeasurements(next);
    if (!isLastStep) {
      moveTo(stepIndex + 1);
      return;
    }
    await runAction(action, async () => {
      if (next.heightCm !== undefined || next.weightKg !== undefined) {
        try {
          await saveBodyMetrics.mutateAsync(next);
        } catch (err) {
          setMessage(toSaveMessage(err));
          return;
        }
      }
      leave();
    });
  };

  const isTooSoon = () => Date.now() - lastMoveAt.current < DOUBLE_TAP_MS;

  const handleContinue = () => {
    if (isBusy || isTooSoon()) return;
    Keyboard.dismiss();
    // Closing the keyboard corrects the number, which the user should see.
    if (hasUnfinishedNumber.current) return;
    clearMessages();
    switch (step) {
      case "SEX":
        if (sex === null) setIsAnswerMissing(true);
        else moveTo(stepIndex + 1);
        return;
      case "BIRTH_DATE":
        if (isBirthDateSet) void saveAndContinue();
        else setIsAnswerMissing(true);
        return;
      case "HEIGHT":
        void finishMeasurement("continue", { ...measurements, heightCm });
        return;
      case "WEIGHT":
        void finishMeasurement("continue", { ...measurements, weightKg });
    }
  };

  const handleSkip = () => {
    if (isBusy || isTooSoon()) return;
    Keyboard.dismiss();
    clearMessages();
    switch (step) {
      case "SEX":
        setSex(null);
        moveTo(stepIndex + 1);
        return;
      case "BIRTH_DATE":
        return;
      case "HEIGHT":
        void finishMeasurement("skip", { weightKg: measurements.weightKg });
        return;
      case "WEIGHT":
        void finishMeasurement("skip", { heightCm: measurements.heightCm });
    }
  };

  const canLeave = returnTo === undefined && router.canGoBack();

  const handleBack = () => {
    if (isBusy) return;
    if (stepIndex > 0) moveTo(stepIndex - 1);
    else if (canLeave) router.back();
  };

  // Otherwise, it would also catch Back on the deletion screen on top.
  const isFocused = useIsFocused();
  useStayOnScreen({
    isActive: isFocused && (isBusy || stepIndex > 0),
    onBackPress: handleBack,
    canSwipeBack: false,
  });

  return {
    step,
    stepNumber: stepIndex + 1,
    stepCount: steps.length,
    isLastStep,
    sex,
    birthDate,
    /** Null until the person has set a date. */
    age: isBirthDateSet ? age : null,
    heightCm,
    weightKg,
    isAnswerMissing,
    message,
    pendingAction,
    isBusy,
    underage,
    chooseSex: (chosen: Sex) => {
      setSex(chosen);
      clearMessages();
    },
    changeBirthDate: (picked: string) => {
      setBirthDate(picked);
      setIsBirthDateSet(true);
      clearMessages();
    },
    changeHeight: (picked: number) => {
      hasUnfinishedNumber.current = false;
      setPickedHeightCm(picked);
    },
    changeWeight: (picked: number) => {
      hasUnfinishedNumber.current = false;
      setPickedWeightKg(picked);
    },
    markNumberUnfinished: (isUnfinished: boolean) => {
      hasUnfinishedNumber.current = isUnfinished;
    },
    handleContinue,
    handleSkip,
    canGoBack: stepIndex > 0 || canLeave,
    handleBack,
  };
};
