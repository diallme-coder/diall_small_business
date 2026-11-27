import { Prisma } from "@prisma/client";

function hasCode(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

/** P2002: a unique constraint failed (duplicate email, duplicate tracking number, ...). */
export const isUniqueViolation = (error: unknown): boolean => hasCode(error, "P2002");

/** P2025: the record an update or delete targeted does not exist. */
export const isNotFound = (error: unknown): boolean => hasCode(error, "P2025");

/** P2034: a serializable transaction lost a race and may be retried. */
export const isSerializationFailure = (error: unknown): boolean => hasCode(error, "P2034");
