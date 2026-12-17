import { StatusCodes } from "http-status-codes";

import ApiError from "./ApiError";

class ForbiddenError extends ApiError {
  constructor(message: string = "Forbidden", code?: string) {
    super(message, StatusCodes.FORBIDDEN, code);
  }
}

export default ForbiddenError;
