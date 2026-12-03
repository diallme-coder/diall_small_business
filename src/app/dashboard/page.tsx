import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatBusinessDateTime } from "@/lib/business-time";
import { APPOINTMENT_SERVICE, SHIPMENT_STATUS } from "@/lib/status-display";
import { formatCents } from "@/lib/money";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { StatCard } from "@/components/shell/StatCard";
import { TaxReturnStatusCard } from "@/components/documents/TaxReturnStatusCard";

export const metadata: Metadata = { title: "Overview" };

async function loadOverview(customerId: string) {
  const [customer, nextAppointment, documentCounts, openInvoices, latestShipment, latestReturn] = await Promise.all([
    db.customer.findUniqueOrThrow({ where: { id: customerId }, select: { firstName: true } }),
    db.appointment.findFirst({
      where: { customerId, startsAt: { gte: new Date() }, status: { in: ["REQUESTED", "CONFIRMED"] } },
      orderBy: { startsAt: "asc" },
    }),
    db.document.groupBy({ by: ["status"], where: { customerId, deletedAt: null }, _count: { _all: true } }),
    db.invoice.aggregate({ where: { customerId, status: "OPEN" }, _sum: { totalCents: true }, _count: { _all: true } }),
    db.shipment.findFirst({ where: { customerId }, orderBy: { createdAt: "desc" } }),
    // Only the fields the customer card shows: the staff note is never read for a customer view.
    db.taxReturn.findFirst({
      where: { customerId },
      orderBy: [{ taxYear: "desc" }, { createdAt: "desc" }],
      select: { taxYear: true, returnType: true, status: true, filedAt: true },
    }),
  ]);

  const countFor = (...statuses: string[]) =>
    documentCounts.filter((row) => statuses.includes(row.status)).reduce((sum, row) => sum + row._count._all, 0);

  return {
    customer,
    nextAppointment,
    documentsReceived: countFor("RECEIVED", "REVIEWED"),
    documentsRejected: countFor("REJECTED"),
    openInvoiceCount: openInvoices._count._all,
    openInvoiceCents: openInvoices._sum.totalCents ?? 0,
    latestShipment,
    latestReturn,
  };
}

export default async function DashboardOverviewPage() {
  const user = await requireUser();
  const overview = await loadOverview(user.customerId);
  const { latestReturn, latestShipment, nextAppointment } = overview;

  const documentsNeeded = overview.documentsRejected > 0 || latestReturn?.status === "DOCUMENTS_NEEDED";
  const greetingName = overview.customer.firstName || "there";

  return (
    <>
      <PageHeader title={`Hello, ${greetingName}`} description="Here is where things stand with your appointments, documents, payments and packages." />

      <section aria-label="Quick actions" className="mb-8 flex flex-wrap gap-3">
        <ButtonLink href="/book">Book appointment</ButtonLink>
        <ButtonLink href="/dashboard/documents" variant="secondary">Upload documents</ButtonLink>
        <ButtonLink href="/dashboard/invoices" variant="secondary">Pay invoice</ButtonLink>
        <ButtonLink href="/track" variant="secondary">Track a package</ButtonLink>
      </section>

      <section aria-label="Account summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Next appointment" value={nextAppointment ? formatBusinessDateTime(nextAppointment.startsAt) : "None scheduled"}>
          {nextAppointment ? (
            <>
              <p>{APPOINTMENT_SERVICE[nextAppointment.service].label}, {nextAppointment.status === "CONFIRMED" ? "confirmed" : "waiting for confirmation"}</p>
              <Link href="/dashboard/appointments" className="font-semibold text-navy underline">View appointments</Link>
            </>
          ) : (
            <Link href="/book" className="font-semibold text-navy underline">Book a visit</Link>
          )}
        </StatCard>

        {latestReturn ? (
          <TaxReturnStatusCard
            label="Tax return"
            taxYear={latestReturn.taxYear}
            returnType={latestReturn.returnType}
            status={latestReturn.status}
            filedAt={latestReturn.filedAt}
          />
        ) : (
          <StatCard label="Tax return" value="No return yet">
            <p>Book a tax appointment to get started.</p>
          </StatCard>
        )}

        <StatCard label="Documents" value={`${overview.documentsReceived} received`}>
          {documentsNeeded ? (
            <>
              <p>
                {overview.documentsRejected > 0
                  ? `${overview.documentsRejected} need to be uploaded again.`
                  : `We still need documents for tax year ${latestReturn?.taxYear}.`}
              </p>
              <Link href="/dashboard/documents" className="font-semibold text-navy underline">Upload documents</Link>
            </>
          ) : (
            <p>Nothing else is needed right now.</p>
          )}
        </StatCard>

        <StatCard label="Open invoices" value={formatCents(overview.openInvoiceCents)}>
          {overview.openInvoiceCount > 0 ? (
            <>
              <p>{overview.openInvoiceCount} waiting for payment.</p>
              <Link href="/dashboard/invoices" className="font-semibold text-navy underline">Pay now</Link>
            </>
          ) : (
            <p>You are all paid up.</p>
          )}
        </StatCard>

        <StatCard label="Latest shipment" value={latestShipment ? SHIPMENT_STATUS[latestShipment.status].label : "No shipments"}>
          {latestShipment ? (
            <>
              <p>{latestShipment.trackingNumber} to {latestShipment.recipientName}, {latestShipment.destCity}</p>
              <Link href="/dashboard/shipments" className="font-semibold text-navy underline">View shipments</Link>
            </>
          ) : (
            <Link href="/track" className="font-semibold text-navy underline">Track a package</Link>
          )}
        </StatCard>

        <Card>
          <h2 className="text-sm font-semibold text-ink-muted">Need help?</h2>
          <p className="mt-2 text-sm text-ink-muted">Your documents are private and only our staff can see them. Never email your Social Security number.</p>
          <Link href="/contact" className="mt-2 inline-block text-sm font-semibold text-navy underline">Contact the office</Link>
        </Card>
      </section>
    </>
  );
}
