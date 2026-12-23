import { logger } from "../logger";
import type { EmailMessage, EmailSendOptions, EmailTransport } from "./types";

export class FakeTransport implements EmailTransport {
  readonly sentEmails: (EmailMessage & EmailSendOptions)[] = [];

  send(
    message: EmailMessage,
    { idempotencyKey }: EmailSendOptions,
  ): Promise<void> {
    this.sentEmails.push({ ...message, idempotencyKey });
    logger.debug(
      { subject: message.subject, idempotencyKey },
      "Email kept in memory by the fake transport",
    );
    return Promise.resolve();
  }
}
