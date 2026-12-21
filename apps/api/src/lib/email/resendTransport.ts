import { Resend, type ErrorResponse } from "resend";

import {
  EmailSendError,
  type EmailMessage,
  type EmailSendOptions,
  type EmailTransport,
} from "./types";

const RESEND_TIMEOUT_MS = 10_000;

/**
 * The SDK reports network failures and unreadable responses as
 * `application_error`, the same name the API uses for its own 500. Quota
 * errors share status 429 with `rate_limit_exceeded`, so only the name tells
 * them apart.
 */
const RETRYABLE_ERROR_NAMES: ReadonlySet<string> = new Set([
  "application_error",
  "rate_limit_exceeded",
  "concurrent_idempotent_requests",
]);

/**
 * The SDK returns any JSON error body as is, without the HTTP status. A body
 * with neither a name nor a status didn't come from Resend but from something
 * in front of it, such as a gateway, so it is worth retrying.
 */
const toEmailSendError = ({
  name,
  statusCode,
  message,
}: Partial<ErrorResponse>): EmailSendError => {
  const isUnrecognised = !name && !statusCode;
  const isRetryable =
    isUnrecognised ||
    (name !== undefined && RETRYABLE_ERROR_NAMES.has(name)) ||
    (statusCode ?? 0) >= 500;

  return new EmailSendError(
    `Resend ${name ?? "unknown error"} (${statusCode ?? "no status"}): ${message ?? "no message"}`,
    isRetryable,
  );
};

type ResendTransportOptions = {
  apiKey: string;
  from: string;
  replyTo: string;
};

export class ResendTransport implements EmailTransport {
  private readonly client: Resend;
  private readonly sender: { from: string; replyTo: string };

  constructor({ apiKey, from, replyTo }: ResendTransportOptions) {
    this.client = new Resend(apiKey);
    this.sender = { from, replyTo };
  }

  async send(
    { to, subject, text, html }: EmailMessage,
    { idempotencyKey }: EmailSendOptions,
  ): Promise<void> {
    const { error } = await this.client.emails.send(
      { ...this.sender, to, subject, text, html },
      { idempotencyKey, signal: AbortSignal.timeout(RESEND_TIMEOUT_MS) },
    );
    if (error) throw toEmailSendError(error);
  }
}
