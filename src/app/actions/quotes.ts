"use server";

import { revalidatePath } from "next/cache";
import { QuoteStatus, ShipmentDirection } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { getBusiness } from "@/lib/business-settings";
import { MAX_WEIGHT_LB, shippingPriceCents } from "@/lib/niger-shipping";
import { isHoneypotFilled, RATE_LIMIT_MESSAGE, sensitiveSafeText } from "@/lib/public-forms";
import { dollarsToCents, email, nullableText, optionalText } from "@/lib/validation";
import { logActivity, logInput } from "@/lib/activity";
import { getCurrentUser, requireStaff } from "@/lib/auth";
import { DIRECTION_LABEL } from "@/lib/niger-shipping";
import { formatCents } from "@/lib/money";

const quoteRequestSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email,
  phone: optionalText(30).refine((v) => v === undefined || /^[0-9+()\-.\s]{7,30}$/.test(v), "Enter a valid phone number."),
  direction: z.enum(ShipmentDirection, { error: "Choose where the package is going." }),
  weightLb: z.coerce.number({ error: "Enter the weight in pounds." }).positive("Enter the weight in pounds.").max(MAX_WEIGHT_LB, `The limit is ${MAX_WEIGHT_LB} lb per package. Call us for larger shipments.`),
  contents: sensitiveSafeText(300).optional().transform((v) => v || undefined),
});

export async function requestQuote(input: unknown): Promise<ActionResult> {
  if (isHoneypotFilled(input)) return ok(undefined); // pretend success so bots learn nothing
  if (await recordHitAndCheckLimit("quote")) return fail(RATE_LIMIT_MESSAGE);

  const parsed = quoteRequestSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const quote = parsed.data;

  // Recomputed here: the client's estimate is never trusted.
  const { shippingRates, services } = await getBusiness();
  if (!services.shipping) return fail("We are not taking new shipments right now. Please call us.");
  const created = await db.quoteRequest.create({
    data: { ...quote, estimateCents: shippingPriceCents(quote.direction, quote.weightLb, shippingRates) },
    select: { id: true },
  });
  await logActivity({
    actor: (await getCurrentUser()) ?? { guestEmail: quote.email },
    kind: "input",
    area: "quotes",
    action: "quote.requested",
    summary: `Asked for a shipping quote: ${DIRECTION_LABEL[quote.direction]}, ${quote.weightLb} lb`,
    target: { type: "quote", id: created.id },
  });
  revalidatePath("/admin/inbox");
  return ok(undefined, "Thank you! We received your request and will email you an exact quote soon.");
}

const quoteResponseSchema = z.object({
  id: z.string().min(1),
  status: z.enum(QuoteStatus),
  quotedDollars: optionalText(12).pipe(dollarsToCents.optional()),
  staffNote: nullableText(1000),
});

export async function respondToQuote(input: unknown): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = quoteResponseSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { id, status, quotedDollars, staffNote } = parsed.data;

  const existing = await db.quoteRequest.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return fail("That quote request no longer exists.");

  await db.quoteRequest.update({
    where: { id },
    data: { status, quotedCents: quotedDollars ?? null, staffNote },
  });
  await logInput(staff, "quotes", "quote.answered", `Updated a shipping quote: ${status.toLowerCase()}${quotedDollars != null ? `, ${formatCents(quotedDollars)}` : ""}`, { type: "quote", id });
  revalidatePath("/admin/inbox");
  return ok(undefined, "Quote saved.");
}
