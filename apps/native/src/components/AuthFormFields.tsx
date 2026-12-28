import React from "react";
import { View, StyleSheet } from "react-native";
import {
  useForm,
  Controller,
  type FieldValues,
  type DefaultValues,
  type Path,
} from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ZodType } from "zod";

import { AuthInput, type AuthInputProps } from "@repo/ui";

export type FieldConfig<T> = {
  name: keyof T & string;
  /** Cleans up what the user typed or pasted before the form stores it. */
  formatText?: (text: string) => string;
} & AuthInputProps;

type AuthFormFieldsProps<T extends FieldValues> = {
  schema: ZodType<T, T>;
  defaultValues: DefaultValues<T>;
  fields: FieldConfig<T>[];
  onSubmit: (values: T) => void | Promise<void>;
  /** `getValues` reads what the user has typed so far, valid or not. */
  renderExtraRow?: (getValues: () => T) => React.ReactNode;
  /**
   * `clearField` empties one field and removes its error. `submitWith` validates
   * like `submit`, but calls another handler.
   */
  renderSubmit: (
    submit: () => void,
    clearField: (name: Path<T>) => void,
    submitWith: (onValid: (values: T) => void) => void,
  ) => React.ReactNode;
};

const AuthFormFields = <T extends FieldValues>({
  schema,
  defaultValues,
  fields,
  onSubmit,
  renderExtraRow,
  renderSubmit,
}: AuthFormFieldsProps<T>) => {
  const {
    control,
    getValues,
    handleSubmit,
    resetField,
    formState: { errors },
  } = useForm<T>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues,
  });

  return (
    <View style={styles.formContainer}>
      {fields.map(({ name, formatText, ...inputProps }) => (
        <Controller
          key={name}
          control={control}
          name={name as Path<T>}
          render={({ field }) => {
            const value = field.value;
            const error = errors[name]?.message as string | undefined;
            return (
              <AuthInput
                {...inputProps}
                value={value}
                onChangeText={(text) =>
                  field.onChange(formatText ? formatText(text) : text)
                }
                onBlur={field.onBlur}
                error={error}
              />
            );
          }}
        />
      ))}

      {renderExtraRow?.(getValues)}

      {renderSubmit(
        () => {
          void handleSubmit(onSubmit)();
        },
        (name) => resetField(name),
        (onValid) => {
          void handleSubmit(onValid)();
        },
      )}
    </View>
  );
};

export default AuthFormFields;

const styles = StyleSheet.create({
  formContainer: {
    backgroundColor: "transparent",
    borderRadius: 12,
  },
});
