import { StatusCodes } from "http-status-codes";

import { ResendTransport } from "../../../../src/lib/email/resendTransport";
import { EmailSendError } from "../../../../src/lib/email/types";

const MESSAGE = {
  to: "user@example.com",
  subject: "Subject",
  text: "Text",
  html: "<p>Text</p>",
};

const mockFetch = vi.fn<typeof fetch>();

const send = () =>
  new ResendTransport({
    apiKey: "re_test",
    from: "Cali AI <noreply@example.com>",
    replyTo: "support@example.com",
  }).send(MESSAGE, { idempotencyKey: "email-1" });

const stubError = (statusCode: number, name: string) =>
  mockFetch.mockResolvedValue(
    Response.json(
      { statusCode, name, message: "details" },
      {
        status: statusCode,
      },
    ),
  );

const catchSendError = async (): Promise<EmailSendError> => {
  const error: unknown = await send().catch((e: unknown) => e);
  if (!(error instanceof EmailSendError)) {
    throw new Error("Expected an EmailSendError");
  }
  return error;
};

beforeEach(() => {
  mockFetch.mockReset();
  vi.stubGlobal("fetch", mockFetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ResendTransport", () => {
  it("sends the message with the sender, idempotency key and a timeout", async () => {
    mockFetch.mockResolvedValue(Response.json({ id: "sent-1" }));

    await send();

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(init?.body as string)).toEqual({
      ...MESSAGE,
      from: "Cali AI <noreply@example.com>",
      reply_to: "support@example.com",
    });
    expect(new Headers(init?.headers).get("Idempotency-Key")).toBe("email-1");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it.for([
    [StatusCodes.TOO_MANY_REQUESTS, "rate_limit_exceeded"],
    [StatusCodes.CONFLICT, "concurrent_idempotent_requests"],
    [StatusCodes.INTERNAL_SERVER_ERROR, "application_error"],
    [StatusCodes.SERVICE_UNAVAILABLE, "service_unavailable"],
  ] as const)("treats %s %s as retryable", async ([status, name]) => {
    stubError(status, name);

    expect((await catchSendError()).isRetryable).toBe(true);
  });

  it("treats a network failure as retryable", async () => {
    mockFetch.mockRejectedValue(new TypeError("fetch failed"));

    expect((await catchSendError()).isRetryable).toBe(true);
  });

  it("treats a 5xx response that isn't JSON as retryable", async () => {
    mockFetch.mockResolvedValue(
      new Response("<html>Bad gateway</html>", {
        status: StatusCodes.BAD_GATEWAY,
      }),
    );

    expect((await catchSendError()).isRetryable).toBe(true);
  });

  it.for([StatusCodes.BAD_GATEWAY, StatusCodes.SERVICE_UNAVAILABLE])(
    "treats a %s whose JSON body has no name or status as retryable",
    async (status) => {
      mockFetch.mockResolvedValue(
        Response.json({ message: "Service Unavailable" }, { status }),
      );

      expect((await catchSendError()).isRetryable).toBe(true);
    },
  );

  it.for([
    [StatusCodes.TOO_MANY_REQUESTS, "daily_quota_exceeded"],
    [StatusCodes.TOO_MANY_REQUESTS, "monthly_quota_exceeded"],
    [StatusCodes.BAD_REQUEST, "validation_error"],
    [StatusCodes.UNAUTHORIZED, "validation_error"],
    [StatusCodes.UNAUTHORIZED, "missing_api_key"],
    [StatusCodes.FORBIDDEN, "suspended_api_key"],
    [StatusCodes.CONFLICT, "invalid_idempotent_request"],
    [StatusCodes.UNPROCESSABLE_ENTITY, "missing_required_field"],
  ] as const)("treats %s %s as permanent", async ([status, name]) => {
    stubError(status, name);

    const error = await catchSendError();

    expect(error.isRetryable).toBe(false);
    expect(error.message).toContain(name);
  });
});
