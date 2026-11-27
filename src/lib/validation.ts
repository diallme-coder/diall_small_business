// Zod building blocks for server actions. Client-safe.
//
// Update semantics: `undefined` means "leave the column alone" (or omit it on create); `null` means
// "clear the column". `optionalText` yields undefined for blank input, `nullableText` yields null.
import { z } from "zod";
import { parseDollarsToCents } from "./money";

/** Trimmed text; blank becomes `undefined`. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .optional()
    .transform((value) => value || undefined);

/** Trimmed text; blank becomes `null`, so an update clears the stored value. */
export const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .optional()
    .transform((value) => value || null);

/** Lower-cased, trimmed, valid email address. */
export const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(200);

/** US phone: 10 digits, or 11 starting with 1. Any punctuation is accepted; the result is "718-555-1234". */
export const phoneUS = z
  .string()
  .trim()
  .refine((value) => /^[\d\s()+.-]+$/.test(value), "Enter a valid phone number.")
  .transform((value) => value.replace(/\D/g, ""))
  .refine((digits) => digits.length === 10 || (digits.length === 11 && digits.startsWith("1")), "Enter a 10-digit phone number with area code.")
  .transform((digits) => {
    const national = digits.slice(-10);
    return `${national.slice(0, 3)}-${national.slice(3, 6)}-${national.slice(6)}`;
  });

/** "12.50" or "$12.50" in, integer cents out. */
export const dollarsToCents = z.string().transform((value, ctx) => {
  const cents = parseDollarsToCents(value);
  if (cents === null) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter an amount like 42.50." });
    return z.NEVER;
  }
  return cents;
});
