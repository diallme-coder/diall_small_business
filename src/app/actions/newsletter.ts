"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { isHoneypotFilled, RATE_LIMIT_MESSAGE } from "@/lib/public-forms";
import { email } from "@/lib/validation";

const newsletterSchema = z.object({
  email,
  consent: z.literal(true, { errorMap: () => ({ message: "Please tick the box to agree to receive emails." }) }),
});

export async function subscribeToNewsletter(input: unknown): Promise<ActionResult> {
  if (isHoneypotFilled(input)) return ok(undefined);
  if (await recordHitAndCheckLimit("newsletter")) return fail(RATE_LIMIT_MESSAGE);

  const parsed = newsletterSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);

  const now = new Date();
  // Re-subscribing records fresh consent and clears any earlier unsubscribe.
  await db.newsletterSubscriber.upsert({
    where: { email: parsed.data.email },
    create: { email: parsed.data.email, consentAt: now },
    update: { consentAt: now, unsubscribedAt: null },
  });
  return ok(undefined, "You're subscribed");
}
