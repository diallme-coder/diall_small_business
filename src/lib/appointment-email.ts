import "server-only";
import type { AppointmentService } from "@prisma/client";
import { appointmentMessage, type AppointmentEmailKind } from "./appointment-message";
import type { Business } from "./business-profile";
import { sendEmail, siteUrl, type EmailOutcome } from "./email";

type AppointmentForEmail = { service: AppointmentService; startsAt: Date; name: string };

/**
 * Sends one appointment email through the same Resend account the shipping emails use. Never throws:
 * a booking is kept even when the email cannot go out, and the daily cron retries a failed reminder.
 */
export function sendAppointmentEmail(kind: AppointmentEmailKind, to: string, appointment: AppointmentForEmail, business: Business): Promise<EmailOutcome> {
  const message = appointmentMessage({ kind, ...appointment }, business, siteUrl());
  return sendEmail({ to, ...message, replyTo: business.email });
}
