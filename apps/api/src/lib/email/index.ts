import { env } from "../../config/env";
import { FakeTransport } from "./fakeTransport";
import { ResendTransport } from "./resendTransport";
import type { EmailTransport } from "./types";

let transport: EmailTransport | undefined;

const createEmailTransport = (): EmailTransport => {
  const { transport: kind, resendApiKey, from, replyTo } = env.email;
  if (kind === "fake") return new FakeTransport();
  if (!resendApiKey) throw new Error("RESEND_API_KEY is not configured");
  return new ResendTransport({ apiKey: resendApiKey, from, replyTo });
};

export const getEmailTransport = (): EmailTransport =>
  (transport ??= createEmailTransport());

export { EmailSendError } from "./types";
