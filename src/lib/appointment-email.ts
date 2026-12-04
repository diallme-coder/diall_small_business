import "server-only";
import { after } from "next/server";
import type { AppointmentService } from "@prisma/client";
import { confirmationCoversReminder } from "./appointments";
import { appointmentMessageForSite, type AppointmentEmailKind } from "./appointment-message";
import type { Business } from "./business-profile";
import { db } from "./db";
import { emailConfigured, sendEmail, type EmailOutcome } from "./email";

type AppointmentForEmail = { service: AppointmentService; startsAt: Date; name: string; language: string; confirmed?: boolean };

/**
 * Sends one appointment email through the same Resend account the shipping emails use. Never throws:
 * a booking is kept even when the email cannot go out, and the daily cron retries a failed reminder.
 */
export async function sendAppointmentEmail(kind: AppointmentEmailKind, to: string, appointment: AppointmentForEmail, business: Business): Promise<EmailOutcome> {
  const built = appointmentMessageForSite({ kind, ...appointment }, business);
  if (!built.ok) {
    console.error("Appointment email: could not build the message", built.error);
    return { sent: false, reason: "The appointment email could not be built." };
  }
  return sendEmail({ to, ...built.message, replyTo: business.email });
}

type ConfirmationBooking = {
  id: string;
  service: AppointmentService;
  startsAt: Date;
  email: string | null;
  name: string;
  /** The language chosen on the booking; the email follows it. */
  language: string;
  /** True when staff booked it at the counter, so the email does not promise a call to confirm the time. */
  confirmed?: boolean;
};

/**
 * The written confirmation both booking paths send: the time, the address and what to bring in the
 * appointment's language. It goes out after the action has answered, so Resend can take its seconds
 * without holding up a visitor or a counter. A booking inside the reminder lead is marked as covered
 * once the mail has gone out, so the cron does not repeat the same details; a failed send stays
 * unmarked, and the cron's reminder is then the only word the customer gets. Because the marker is
 * written after the send, a cron pass in the seconds between the booking and this update can still
 * send one extra reminder: a rare duplicate is preferred to a lost one. Nothing is sent, or marked,
 * without an address or a configured email service.
 */
export function sendBookingConfirmation(booking: ConfirmationBooking, business: Business): void {
  const { id, service, startsAt, email, name, language, confirmed = false } = booking;
  if (!email || !emailConfigured()) return;
  const now = new Date();
  after(async () => {
    const sent = await sendAppointmentEmail("confirmation", email, { service, startsAt, name, language, confirmed }, business).catch(() => ({ sent: false as const, reason: "" }));
    if (!sent.sent) return;
    if (!confirmationCoversReminder(startsAt, now)) return;
    await db.appointment.update({ where: { id }, data: { reminderSentAt: now } }).catch(() => undefined);
  });
}
