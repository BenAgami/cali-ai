/** The `status` of an `ApiError` when no usable response came back. */
export const NO_RESPONSE_STATUS = 0;

export class ApiError extends Error {
  public readonly name: string;
  public readonly status: number;
  public readonly code: string | undefined;
  public readonly retryAfterSeconds: number | undefined;

  constructor(
    status: number,
    message: string,
    code?: string,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
