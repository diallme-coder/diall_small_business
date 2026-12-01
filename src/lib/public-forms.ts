// Rules shared by every public form (contact, quote, booking, newsletter). Client-safe: the browser
// gives instant feedback and the server action stays the authority.
import { z } from "zod";
import { containsCardLike, containsSsnLike } from "./sensitive-data";

/** Hidden field real visitors never fill in; bots do. */
export const HONEYPOT_FIELD = "company_website";

export const RATE_LIMIT_MESSAGE = "Too many requests from your connection. Please wait a few minutes or call us.";

export const SENSITIVE_NUMBER_MESSAGE =
  "Please remove Social Security / ITIN numbers and card numbers from your message. We never need them here; we will ask for what we need in person or through the secure upload portal.";

export function isHoneypotFilled(input: unknown): boolean {
  if (typeof input !== "object" || input === null) return false;
  const value = (input as Record<string, unknown>)[HONEYPOT_FIELD];
  return typeof value === "string" && value.trim() !== "";
}

/** Predicate for refinements: true when the text holds no SSN/ITIN-like or card-like number. */
export const hasNoSensitiveNumbers = (text: string): boolean => !containsSsnLike(text) && !containsCardLike(text);

/** Trimmed free text (up to `max` characters) that rejects SSN/ITIN and card numbers. */
export const sensitiveSafeText = (max: number) =>
  z.string().trim().max(max, `Use ${max} characters or fewer.`).refine(hasNoSensitiveNumbers, SENSITIVE_NUMBER_MESSAGE);
