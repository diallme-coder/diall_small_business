import { logActivity } from "@/lib/activity";
import { sendAppointmentEmail } from "@/lib/appointment-email";
import { APPOINTMENTS } from "@/lib/business";
import { getBusiness } from "@/lib/business-settings";
import { cronRefusal } from "@/lib/cron-auth";
import { db } from "@/lib/db";
import { emailConfigured } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LEAD_MS = APPOINTMENTS.reminderLeadHours * 60 * 60 * 1000;

/**
 * Run hourly (see vercel.json). Emails the 24-hour reminder for every booked appointment that starts
 * inside the reminder window, then marks it sent so it goes out once. A reminder that fails is unmarked,
 * so the next run tries again. Protected by CRON_SECRET, which Vercel sends with each run.
 */
export async function GET(request: Request) {
  const refusal = cronRefusal(request);
  if (refusal) return refusal;

  const now = new Date();
  const due = await db.appointment.findMany({
    where: {
      status: { in: ["REQUESTED", "CONFIRMED"] },
      reminderSentAt: null,
      startsAt: { gt: now, lte: new Date(now.getTime() + LEAD_MS) },
      // No address on file, no email: those are confirmed by phone, as they always were.
      customer: { is: { email: { not: null } } },
    },
    select: {
      id: true,
      service: true,
      startsAt: true,
      language: true,
      customer: { select: { email: true, firstName: true } },
    },
    orderBy: { startsAt: "asc" },
    take: 200,
  });

  // Without an email service nothing can go out; leave every reminder unmarked for when it is set up.
  if (!emailConfigured()) return Response.json({ due: due.length, sent: 0, failed: 0, skipped: "email not configured" });

  const business = await getBusiness();
  let sent = 0;
  let failed = 0;

  for (const appointment of due) {
    // Claim it first so two overlapping runs cannot both send, and so a crash mid-send is not a duplicate.
    const claimed = await db.appointment.updateMany({
      where: { id: appointment.id, reminderSentAt: null },
      data: { reminderSentAt: new Date() },
    });
    if (claimed.count === 0) continue;

    const to = appointment.customer.email;
    if (!to) continue;
    const outcome = await sendAppointmentEmail(
      "reminder",
      to,
      { service: appointment.service, startsAt: appointment.startsAt, name: appointment.customer.firstName ?? "", language: appointment.language },
      business,
    );

    if (!outcome.sent) {
      failed++;
      await db.appointment.update({ where: { id: appointment.id }, data: { reminderSentAt: null } }).catch(() => undefined);
      console.warn("Appointment reminder not sent.", appointment.id, outcome.reason);
      continue;
    }

    sent++;
    await logActivity({
      actor: "system",
      kind: "output",
      area: "appointments",
      action: "appointment.reminder_sent",
      summary: `Emailed the day-before reminder for an appointment on ${appointment.startsAt.toISOString()}`,
      target: { type: "appointment", id: appointment.id },
    });
  }

  return Response.json({ due: due.length, sent, failed });
}
