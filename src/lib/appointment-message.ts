// The words of an appointment email. Pure, so tests and any server code can build one; the sending
// lives in appointment-email.ts. Times are shown on the New York wall clock, like the rest of the site.
import type { AppointmentService } from "@prisma/client";
import { APPOINTMENT_CHECKLIST } from "./business";
import type { Business } from "./business-profile";
import { formatBusinessDate, formatBusinessTime } from "./business-time";
import { escapeHtml } from "./escape-html";
import { APPOINTMENT_SERVICE } from "./status-display";

export type AppointmentEmailKind = "confirmation" | "reminder";

export type AppointmentMessageInput = {
  kind: AppointmentEmailKind;
  service: AppointmentService;
  startsAt: Date;
  /** The name the customer booked with. Only the first word is used, for the greeting. */
  name: string;
  /** A counter booking is already agreed with the customer, so its confirmation does not promise a call. */
  confirmed?: boolean;
};

export type AppointmentMessage = { subject: string; text: string; html: string };

const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] || "there";

/**
 * The confirmation sent as soon as a booking is made, and the reminder sent a day before. Both carry
 * the service, the time, the office address, what to bring and the phone number to call.
 */
export function appointmentMessage(input: AppointmentMessageInput, business: Business, site: string): AppointmentMessage {
  const service = APPOINTMENT_SERVICE[input.service].label;
  const when = `${formatBusinessDate(input.startsAt)} at ${formatBusinessTime(input.startsAt)} (New York time)`;
  const where = business.fullAddress;
  const bringUrl = `${site}/faq#bring`;
  const greeting = `Hi ${firstNameOf(input.name)},`;
  const intro =
    input.kind === "confirmation"
      ? input.confirmed
        ? "Your appointment is booked and confirmed. Here is everything you need to bring."
        : "Your appointment is booked. We will call you to confirm the time; until then it is held for you."
      : "Your appointment is coming up. Here are the details again.";
  const change = `Need to change or cancel? Call ${business.phone}.`;
  const footer = `${business.name} · ${business.phone} · ${business.email}`;

  const subject =
    input.kind === "confirmation"
      ? `Appointment booked: ${formatBusinessDate(input.startsAt)} at ${formatBusinessTime(input.startsAt)}`
      : `Reminder: your appointment on ${formatBusinessDate(input.startsAt)} at ${formatBusinessTime(input.startsAt)}`;

  const text = [
    greeting,
    "",
    intro,
    "",
    `Service: ${service}`,
    `When: ${when}`,
    `Where: ${where}`,
    "",
    "What to bring:",
    ...APPOINTMENT_CHECKLIST.map((item) => `- ${item}`),
    "",
    `The full checklist is here: ${bringUrl}`,
    change,
    "",
    footer,
  ].join("\n");

  const row = (label: string, value: string) =>
    `<tr><td style="padding:4px 12px 4px 0;color:#55606f;vertical-align:top">${escapeHtml(label)}</td><td style="padding:4px 0;font-weight:600">${escapeHtml(value)}</td></tr>`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#0f1a2e;line-height:1.5">
<p>${escapeHtml(greeting)}</p>
<p>${escapeHtml(intro)}</p>
<table style="border-collapse:collapse">${row("Service", service)}${row("When", when)}${row("Where", where)}</table>
<p style="margin-bottom:4px"><strong>What to bring</strong></p>
<ul style="margin-top:0">${APPOINTMENT_CHECKLIST.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
<p><a href="${escapeHtml(bringUrl)}" style="color:#1d3a6e;font-weight:600">See the full checklist</a></p>
<p>${escapeHtml(change)}</p>
<p style="color:#55606f;font-size:13px">${escapeHtml(footer)}</p>
</div>`;

  return { subject, text, html };
}
