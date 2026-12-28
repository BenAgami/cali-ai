import { StatusCodes } from "http-status-codes";

import { requestPasswordReset } from "../../../src/controllers/passwordReset";
import passwordResetService from "../../../src/services/passwordResetService";

import { createMockRequest, createMockResponse } from "../helpers/expressMocks";

vi.mock("../../../src/services/passwordResetService", () => ({
  default: { trySendCode: vi.fn() },
}));

describe("requestPasswordReset", () => {
  it("responds before the lookup starts, and doesn't wait for it", () => {
    vi.mocked(passwordResetService.trySendCode).mockReturnValue(
      new Promise(() => {}),
    );
    const res = createMockResponse();

    requestPasswordReset(
      createMockRequest({ body: { email: "user@example.com" } }),
      res,
    );

    expect(res.status).toHaveBeenCalledWith(StatusCodes.ACCEPTED);
    expect(passwordResetService.trySendCode).toHaveBeenCalledWith(
      "user@example.com",
    );
    expect(res.json.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(passwordResetService.trySendCode).mock.invocationCallOrder[0],
    );
  });

  it("gives a repeat the same response without sending a code", () => {
    vi.mocked(passwordResetService.trySendCode).mockClear();
    const res = createMockResponse();
    res.locals.isCodeSkipped = true;

    requestPasswordReset(
      createMockRequest({ body: { email: "user@example.com" } }),
      res,
    );

    expect(res.status).toHaveBeenCalledWith(StatusCodes.ACCEPTED);
    expect(passwordResetService.trySendCode).not.toHaveBeenCalled();
  });
});
