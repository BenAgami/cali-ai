import React, {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  getDefaultUnits,
  type HeightUnit,
  type WeightUnit,
} from "@repo/common";

const HEIGHT_UNIT_KEY = "heightUnit";
const WEIGHT_UNIT_KEY = "weightUnit";

type UnitsContextType = {
  heightUnit: HeightUnit;
  weightUnit: WeightUnit;
  chooseHeightUnit: (unit: HeightUnit) => void;
  chooseWeightUnit: (unit: WeightUnit) => void;
};

const UnitsContext = createContext<UnitsContextType | null>(null);

const saveUnit = async (key: string, unit: HeightUnit | WeightUnit) => {
  try {
    await AsyncStorage.setItem(key, unit);
  } catch (e) {
    console.warn("[UnitsContext] Failed to save a unit to storage", e);
  }
};

const getPhoneUnits = () =>
  getDefaultUnits(Intl.DateTimeFormat().resolvedOptions().locale);

/** Only how values are shown and typed. The API always gets cm and kg. */
export const UnitsProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [units, setUnits] = useState(getPhoneUnits);

  useEffect(() => {
    const loadUnits = async () => {
      try {
        const [height, weight] = await Promise.all([
          AsyncStorage.getItem(HEIGHT_UNIT_KEY),
          AsyncStorage.getItem(WEIGHT_UNIT_KEY),
        ]);
        setUnits((current) => ({
          heightUnit:
            height === "cm" || height === "ft" ? height : current.heightUnit,
          weightUnit:
            weight === "kg" || weight === "lb" ? weight : current.weightUnit,
        }));
      } catch (e) {
        console.warn("[UnitsContext] Failed to load units from storage", e);
      }
    };
    void loadUnits();
  }, []);

  const chooseHeightUnit = (heightUnit: HeightUnit) => {
    setUnits((current) => ({ ...current, heightUnit }));
    void saveUnit(HEIGHT_UNIT_KEY, heightUnit);
  };

  const chooseWeightUnit = (weightUnit: WeightUnit) => {
    setUnits((current) => ({ ...current, weightUnit }));
    void saveUnit(WEIGHT_UNIT_KEY, weightUnit);
  };

  return (
    <UnitsContext.Provider
      value={{ ...units, chooseHeightUnit, chooseWeightUnit }}
    >
      {children}
    </UnitsContext.Provider>
  );
};

export const useUnits = (): UnitsContextType => {
  const context = useContext(UnitsContext);
  if (!context) throw new Error("useUnits must be used within a UnitsProvider");
  return context;
};
