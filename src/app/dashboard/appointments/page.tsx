import type { Metadata } from "next";
import { AppointmentStatusBadge } from "@/components/booking/AppointmentStatusBadge";
import { ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { formatBusinessDateTime } from "@/lib/business-time";
import { db } from "@/lib/db";
import { APPOINTMENT_SERVICE } from "@/lib/status-display";
import { CancelAppointmentButton } from "./_components/CancelAppointmentButton";

export const metadata: Metadata = { title: "My appointments" };
export const dynamic = "force-dynamic";

type Row = Awaited<ReturnType<typeof loadAppointments>>[number];

function loadAppointments(customerId: string) {
  return db.appointment.findMany({ where: { customerId }, orderBy: { startsAt: "desc" } });
}

function isUpcoming(a: Row, now: Date): boolean {
  return a.startsAt > now && (a.status === "REQUESTED" || a.status === "CONFIRMED");
}

function AppointmentCard({ appointment, cancellable }: { appointment: Row; cancellable: boolean }) {
  return (
    <Card className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-1">
        <p className="text-lg font-semibold text-ink">{APPOINTMENT_SERVICE[appointment.service].label}</p>
        <p className="text-ink">{formatBusinessDateTime(appointment.startsAt)}</p>
        <p className="text-sm text-ink-muted">Language: {appointment.language}</p>
        {appointment.source === "GUEST" ? (
          <p className="text-sm text-ink-muted">Requested on our website — we&apos;ll call to confirm.</p>
        ) : (
          appointment.notes && <p className="text-sm text-ink-muted">Your notes: {appointment.notes}</p>
        )}
        <AppointmentStatusBadge status={appointment.status} />
      </div>
      {cancellable && <CancelAppointmentButton appointmentId={appointment.id} />}
    </Card>
  );
}

export default async function DashboardAppointmentsPage() {
  const user = await requireUser();
  const now = new Date();
  const all = await loadAppointments(user.customerId);
  const upcoming = all.filter((a) => isUpcoming(a, now)).reverse();
  const past = all.filter((a) => !isUpcoming(a, now));

  return (
    <div className="space-y-8">
      <PageHeader
        title="My appointments"
        description="Times are shown in New York time."
        actions={<ButtonLink href="/book">Book an appointment</ButtonLink>}
      />

      <section aria-labelledby="upcoming-heading" className="space-y-3">
        <h2 id="upcoming-heading" className="text-xl font-bold text-ink">Upcoming</h2>
        {upcoming.length === 0 ? (
          <EmptyState title="No upcoming appointments">Book a time that works for you.</EmptyState>
        ) : (
          upcoming.map((a) => <AppointmentCard key={a.id} appointment={a} cancellable />)
        )}
      </section>

      <section aria-labelledby="past-heading" className="space-y-3">
        <h2 id="past-heading" className="text-xl font-bold text-ink">Past and cancelled</h2>
        {past.length === 0 ? (
          <EmptyState title="Nothing here yet" />
        ) : (
          past.map((a) => <AppointmentCard key={a.id} appointment={a} cancellable={false} />)
        )}
      </section>
    </div>
  );
}
