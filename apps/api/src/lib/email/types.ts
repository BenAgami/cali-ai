export type EmailContent = {
  subject: string;
  text: string;
  html: string;
};

export type EmailMessage = EmailContent & { to: string };

export type EmailSendOptions = { idempotencyKey: string };

export type EmailTransport = {
  send: (message: EmailMessage, options: EmailSendOptions) => Promise<void>;
};

export class EmailSendError extends Error {
  constructor(
    message: string,
    readonly isRetryable: boolean,
  ) {
    super(message);
    this.name = "EmailSendError";
  }
}
