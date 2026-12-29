import React from "react";

import { getEmailCompletion } from "@repo/common";

import TextField, { type TextFieldProps } from "@src/components/form/TextField";

type EmailFieldProps = Omit<
  TextFieldProps,
  "label" | "isPassword" | "completion" | "onAcceptCompletion"
> & {
  label?: string;
  value: string;
  onChangeText: (email: string) => void;
};

const EmailField: React.FC<EmailFieldProps> = ({
  label = "Email",
  value,
  onChangeText,
  ...fieldProps
}) => {
  const completion = getEmailCompletion(value);

  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChangeText}
      completion={completion}
      onAcceptCompletion={() => onChangeText(value + completion)}
      isLeftToRight
      placeholder="you@example.com"
      keyboardType="email-address"
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      autoComplete="email"
      textContentType="emailAddress"
      {...fieldProps}
    />
  );
};

export default EmailField;
