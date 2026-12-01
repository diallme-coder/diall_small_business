"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { isHoneypotFilled, RATE_LIMIT_MESSAGE } from "@/lib/public-forms";
import { email } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

const newsletterSchema = z.object({
  email,
  consent: z.literal(true, { error: "Please tick the box to agree to receive emails." }),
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
  await logActivity({ actor: { guestEmail: parsed.data.email }, kind: "input", area: "newsletter", action: "newsletter.subscribed", summary: "Subscribed to the newsletter" });
  return ok(undefined, "You're subscribed");
}

const tokenSchema = z.string().min(10).max(40);

/** One-click unsubscribe from the link in a newsletter email. Unknown tokens get the same answer. */
export async function unsubscribeWithToken(token: unknown): Promise<ActionResult> {
  const parsed = tokenSchema.safeParse(token);
  if (parsed.success) {
    const subscriber = await db.newsletterSubscriber.findFirst({ where: { unsubscribeToken: parsed.data, unsubscribedAt: null }, select: { id: true, email: true } });
    if (subscriber) {
      await db.newsletterSubscriber.update({ where: { id: subscriber.id }, data: { unsubscribedAt: new Date() } });
      await logActivity({ actor: { guestEmail: subscriber.email }, kind: "input", area: "newsletter", action: "newsletter.unsubscribed", summary: "Unsubscribed from the newsletter (email link)" });
    }
  }
  return ok(undefined, "You're unsubscribed. You won't get our newsletter any more.");
}

/**
 * Unsubscribe by typing an email address. Always gives the same answer, so nobody can use it
 * to find out whether an address is on our list.
 */
export async function unsubscribeWithEmail(input: unknown): Promise<ActionResult> {
  if (await recordHitAndCheckLimit("newsletter-unsubscribe")) return fail(RATE_LIMIT_MESSAGE);
  const parsed = z.object({ email }).safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const { count } = await db.newsletterSubscriber.updateMany({
    where: { email: parsed.data.email, unsubscribedAt: null },
    data: { unsubscribedAt: new Date() },
  });
  if (count > 0) await logActivity({ actor: { guestEmail: parsed.data.email }, kind: "input", area: "newsletter", action: "newsletter.unsubscribed", summary: "Unsubscribed from the newsletter (website form)" });
  return ok(undefined, "If that address was on our list, it's now unsubscribed.");
}
