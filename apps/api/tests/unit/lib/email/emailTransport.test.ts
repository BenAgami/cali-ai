const mockEnv = vi.hoisted(() => ({
  email: {
    transport: "fake",
    resendApiKey: "re_test",
    from: "from@example.com",
    replyTo: "reply@example.com",
  },
}));
const mockLogger = vi.hoisted(() => ({ debug: vi.fn() }));

vi.mock("../../../../src/config/env", () => ({ env: mockEnv }));
vi.mock("../../../../src/lib/logger", () => ({ logger: mockLogger }));

const loadTransport = async (transport: "fake" | "resend") => {
  mockEnv.email.transport = transport;
  const { getEmailTransport } = await import("../../../../src/lib/email");
  return getEmailTransport();
};

beforeEach(() => {
  vi.resetModules();
});

describe("getEmailTransport", () => {
  it.for([
    ["fake", "FakeTransport"],
    ["resend", "ResendTransport"],
  ] as const)("returns the %s transport", async ([kind, className]) => {
    expect((await loadTransport(kind)).constructor.name).toBe(className);
  });

  it("returns the same transport every time", async () => {
    expect(await loadTransport("fake")).toBe(await loadTransport("fake"));
  });
});

describe("FakeTransport", () => {
  it("keeps the message and logs it without its body", async () => {
    const { FakeTransport } =
      await import("../../../../src/lib/email/fakeTransport");
    const transport = new FakeTransport();
    const message = {
      to: "user@example.com",
      subject: "Subject",
      text: "code 123456",
      html: "<p>123456</p>",
    };

    await transport.send(message, { idempotencyKey: "email-1" });

    expect(transport.sentEmails).toEqual([
      { ...message, idempotencyKey: "email-1" },
    ]);
    expect(mockLogger.debug).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(mockLogger.debug.mock.calls)).not.toContain("123456");
  });
});
