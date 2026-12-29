import React from "react";

import TextField, { type TextFieldProps } from "@src/components/form/TextField";

type EmailFieldProps = Omit<TextFieldProps, "label" | "isPassword"> & {
  label?: string;
};

const EmailField: React.FC<EmailFieldProps> = ({
  label = "Email",
  ...fieldProps
}) => (
  <TextField
    label={label}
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

export default EmailField;
