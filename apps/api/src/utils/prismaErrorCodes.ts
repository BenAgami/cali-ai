export const PrismaErrorCode = {
  UNIQUE_CONSTRAINT_VIOLATION: "P2002",
} as const;

type PrismaKnownRequestError = {
  code: string;
  meta?: {
    driverAdapterError?: { cause?: { constraint?: { fields?: unknown } } };
  };
};

export const isPrismaKnownRequestError = (
  error: unknown,
): error is PrismaKnownRequestError =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  typeof error.code === "string";

/**
 * The columns of a violated unique constraint, or an empty array for any other
 * error. With a driver adapter, Prisma doesn't set `meta.target`.
 */
export const getUniqueViolationFields = (error: unknown): unknown[] => {
  if (
    !isPrismaKnownRequestError(error) ||
    error.code !== PrismaErrorCode.UNIQUE_CONSTRAINT_VIOLATION
  ) {
    return [];
  }
  const fields = error.meta?.driverAdapterError?.cause?.constraint?.fields;
  return Array.isArray(fields) ? fields : [];
};
