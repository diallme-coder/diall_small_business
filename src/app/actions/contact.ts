"use server";

import { revalidatePath } from "next/cache";
import { MessageStatus } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";
import { fail, fromZodError, ok, type ActionResult } from "@/lib/action-result";
import { hasNoSensitiveNumbers, isHoneypotFilled, RATE_LIMIT_MESSAGE, SENSITIVE_NUMBER_MESSAGE } from "@/lib/public-forms";
import { BUSINESS } from "@/lib/business";
import { email, optionalText } from "@/lib/validation";
import { CONTACT_TOPICS, MESSAGE_MAX_LENGTH } from "@/components/contact/contact-options";

const contactSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email,
  phone: optionalText(30).refine((v) => v === undefined || /^[0-9+()\-.\s]{7,30}$/.test(v), "Enter a valid phone number."),
  topic: z.enum(CONTACT_TOPICS, { errorMap: () => ({ message: "Choose a topic." }) }),
  language: z.enum(BUSINESS.languages, { errorMap: () => ({ message: "Choose a language." }) }),
  message: z
    .string()
    .trim()
    .min(1, "Write a short message.")
    .max(MESSAGE_MAX_LENGTH, `Please keep your message under ${MESSAGE_MAX_LENGTH} characters.`)
    .refine(hasNoSensitiveNumbers, SENSITIVE_NUMBER_MESSAGE),
});

export async function sendContactMessage(input: unknown): Promise<ActionResult> {
  if (isHoneypotFilled(input)) return ok(undefined);
  if (await recordHitAndCheckLimit("contact")) return fail(RATE_LIMIT_MESSAGE);

  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);

  await db.contactMessage.create({ data: parsed.data });
  revalidatePath("/admin/inbox");
  return ok(undefined, "Thank you! Your message was sent. We will reply as soon as we can.");
}

const messageStatusSchema = z.object({
  id: z.string().min(1),
  status: z.nativeEnum(MessageStatus),
});

export async function setMessageStatus(input: unknown): Promise<ActionResult> {
  await requireStaff();
  const parsed = messageStatusSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);

  const { count } = await db.contactMessage.updateMany({ where: { id: parsed.data.id }, data: { status: parsed.data.status } });
  if (count === 0) return fail("That message no longer exists.");
  revalidatePath("/admin/inbox");
  return ok(undefined);
}
