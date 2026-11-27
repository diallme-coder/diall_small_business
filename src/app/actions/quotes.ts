"use server";

import { revalidatePath } from "next/cache";
import { Carrier, QuoteStatus } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { COUNTRIES, estimateShipping, LIMITS } from "@/lib/shipping-estimate";
import { isHoneypotFilled, RATE_LIMIT_MESSAGE } from "@/lib/public-forms";
import { dollarsToCents, email, nullableText, optionalText } from "@/lib/validation";

const COUNTRY_CODES = COUNTRIES.map((c) => c.code);

const positive = (max: number, label: string) =>
  z.coerce.number({ invalid_type_error: `Enter the ${label}.` }).positive(`Enter the ${label}.`).max(max, `The ${label} is too large for an online quote.`);

const quoteRequestSchema = z
  .object({
    name: z.string().trim().min(1, "Enter your name.").max(100),
    email,
    phone: optionalText(30).refine((v) => v === undefined || /^[0-9+()\-.\s]{7,30}$/.test(v), "Enter a valid phone number."),
    fromZip: z.string().trim().regex(/^\d{5}$/, "Enter a 5-digit ZIP code to ship from."),
    destCountry: z.string().refine((v) => COUNTRY_CODES.includes(v), "Choose a destination country."),
    destPostalCode: optionalText(20),
    weightLb: positive(LIMITS.maxWeightLb, "weight (lb)"),
    lengthIn: positive(LIMITS.maxSideIn, "length (in)"),
    widthIn: positive(LIMITS.maxSideIn, "width (in)"),
    heightIn: positive(LIMITS.maxSideIn, "height (in)"),
    carrierPref: z.union([z.literal("Any"), z.nativeEnum(Carrier)]),
  })
  .superRefine((quote, ctx) => {
    if (quote.destCountry === "US" && !/^\d{5}$/.test(quote.destPostalCode ?? "")) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["destPostalCode"], message: "Enter the 5-digit destination ZIP code." });
    }
  });

export async function requestQuote(input: unknown): Promise<ActionResult> {
  if (isHoneypotFilled(input)) return ok(undefined); // pretend success so bots learn nothing
  if (await recordHitAndCheckLimit("quote")) return fail(RATE_LIMIT_MESSAGE);

  const parsed = quoteRequestSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const quote = parsed.data;

  // Recomputed here: the client's estimate is never trusted.
  const estimate = estimateShipping({ ...quote, destPostalCode: quote.destPostalCode ?? "" });

  await db.quoteRequest.create({
    data: {
      ...quote,
      estimateCents: estimate.ok ? (estimate.options[0]?.priceCents ?? null) : null,
    },
  });
  revalidatePath("/admin/inbox");
  return ok(undefined, "Thank you! We received your request and will email you an exact quote soon.");
}

const quoteResponseSchema = z.object({
  id: z.string().min(1),
  status: z.nativeEnum(QuoteStatus),
  quotedDollars: optionalText(12).pipe(dollarsToCents.optional()),
  quotedCarrier: z.union([z.literal(""), z.nativeEnum(Carrier)]).transform((v) => v || null),
  staffNote: nullableText(1000),
});

export async function respondToQuote(input: unknown): Promise<ActionResult> {
  await requireStaff();
  const parsed = quoteResponseSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { id, status, quotedDollars, quotedCarrier, staffNote } = parsed.data;

  const existing = await db.quoteRequest.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return fail("That quote request no longer exists.");

  await db.quoteRequest.update({
    where: { id },
    data: { status, quotedCents: quotedDollars ?? null, quotedCarrier, staffNote },
  });
  revalidatePath("/admin/inbox");
  return ok(undefined, "Quote saved.");
}
