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

const toEmailSendError = ({
  name,
  statusCode,
  message,
}: ErrorResponse): EmailSendError =>
  new EmailSendError(
    `Resend ${name} (${statusCode ?? "no response"}): ${message}`,
    RETRYABLE_ERROR_NAMES.has(name) || (statusCode ?? 0) >= 500,
  );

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
