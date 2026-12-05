import type { Metadata } from "next";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { BUSINESS } from "@/lib/business";
import { summarize } from "@/lib/billing";
import { businessYear, monthStartUtc, todayISO } from "@/lib/business-time";
import { formatCents } from "@/lib/money";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { StatCard } from "@/components/shell/StatCard";

export const metadata: Metadata = { title: "Reports" };

const MONTHS_SHOWN = 12;
const FILED_STATUSES = ["FILED", "ACCEPTED"] as const;

type MonthRevenue = { key: string; label: string; cents: number };

/** Paid revenue per New York calendar month for the last 12 months, oldest first, gaps filled with zero. */
async function monthlyRevenue(): Promise<MonthRevenue[]> {
  // Prisma stores DateTime as timestamp without time zone holding UTC, so convert to UTC first, then to New York.
  const paidAtLocal = Prisma.sql`("paidAt" AT TIME ZONE 'UTC' AT TIME ZONE ${BUSINESS.timeZone})`;
  // Sales tax is collected for the state, not earned, so revenue is the line subtotal. The by-kind card below
  // sums the same line amounts, so the two still add up. Invoices written before tax have subtotal = total.
  const rows = await db.$queryRaw<{ month: string; cents: number }[]>(Prisma.sql`
    SELECT to_char(date_trunc('month', ${paidAtLocal}), 'YYYY-MM') AS month,
           SUM("subtotalCents")::int AS cents
    FROM "Invoice"
    WHERE status = 'PAID'
      AND ${paidAtLocal} >=
          date_trunc('month', now() AT TIME ZONE ${BUSINESS.timeZone}) - ${`${MONTHS_SHOWN - 1} months`}::interval
    GROUP BY 1
  `);
  const centsByMonth = new Map(rows.map((row) => [row.month, row.cents]));

  const [year, month] = todayISO().split("-").map(Number) as [number, number];
  const labelFormat = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", year: "numeric" });

  return Array.from({ length: MONTHS_SHOWN }, (_, i) => {
    const first = new Date(Date.UTC(year, month - 1 - (MONTHS_SHOWN - 1 - i), 1));
    const key = `${first.getUTCFullYear()}-${String(first.getUTCMonth() + 1).padStart(2, "0")}`;
    return { key, label: labelFormat.format(first), cents: centsByMonth.get(key) ?? 0 };
  });
}

/** This month's paid revenue by line kind: tax services, shipping, everything else. */
async function revenueByKind(monthStart: Date) {
  const items = await db.invoiceItem.findMany({
    where: { invoice: { status: "PAID", paidAt: { gte: monthStart } } },
    select: { kind: true, quantity: true, unitAmountCents: true },
  });
  const { taxServiceCents, shippingCents, otherCents } = summarize(items);
  return { tax: taxServiceCents, shipping: shippingCents, other: otherCents };
}

async function loadReports() {
  const monthStart = monthStartUtc();
  // Returns for tax year N are filed in year N+1, so the "current" tax year is last calendar year.
  const taxYear = businessYear() - 1;

  const [customers, filedThisYear, filedAllTime, shipmentsThisMonth, shipmentsAllTime, revenue, split] = await Promise.all([
    db.customer.count({ where: { deletedAt: null } }),
    db.taxReturn.count({ where: { status: { in: [...FILED_STATUSES] }, taxYear } }),
    db.taxReturn.count({ where: { status: { in: [...FILED_STATUSES] } } }),
    db.shipment.count({ where: { createdAt: { gte: monthStart } } }),
    db.shipment.count(),
    monthlyRevenue(),
    revenueByKind(monthStart),
  ]);

  return { taxYear, customers, filedThisYear, filedAllTime, shipmentsThisMonth, shipmentsAllTime, revenue, split };
}

export default async function AdminReportsPage() {
  const user = await requireStaff();
  const report = await loadReports();

  const thisMonth = report.revenue[report.revenue.length - 1]!;
  const maxCents = Math.max(...report.revenue.map((m) => m.cents), 1);

  return (
    <>
      <PageHeader
        title="Reports"
        description="Business totals. Months follow New York time."
        actions={
          <>
            <ButtonLink href="/admin/reports/sales-tax" variant="secondary">Sales tax & reversals</ButtonLink>
            {can(user.role, "security.lookup") && <ButtonLink href="/admin/security-lookup">Security lookup</ButtonLink>}
          </>
        }
      />

      <section aria-label="Key numbers" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total customers" value={report.customers.toLocaleString("en-US")} />
        <StatCard label="Tax returns filed" value={report.filedThisYear.toLocaleString("en-US")}>
          <p>Tax year {report.taxYear}</p>
          <p>{report.filedAllTime.toLocaleString("en-US")} all time</p>
        </StatCard>
        <StatCard label="Shipments processed" value={report.shipmentsThisMonth.toLocaleString("en-US")}>
          <p>This month</p>
          <p>{report.shipmentsAllTime.toLocaleString("en-US")} all time</p>
        </StatCard>
        <StatCard label="Monthly revenue" value={formatCents(thisMonth.cents)}>
          <p>{thisMonth.label}, paid invoices</p>
        </StatCard>
      </section>

      <section aria-labelledby="revenue-heading" className="mt-8 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 id="revenue-heading" className="text-lg font-bold text-ink">Revenue, last 12 months</h2>
          <ul className="mt-4 space-y-2">
            {report.revenue.map((month) => (
              <li key={month.key} className="grid grid-cols-[5.5rem_1fr_6rem] items-center gap-3 text-sm">
                <span className="text-ink-muted">{month.label}</span>
                <span className="h-4 rounded bg-mist" aria-hidden="true">
                  <span className="block h-full rounded bg-navy" style={{ width: `${(month.cents / maxCents) * 100}%` }} />
                </span>
                <span className="text-right font-semibold tabular-nums text-ink">{formatCents(month.cents)}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="text-lg font-bold text-ink">This month by service</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-ink-muted">Tax services</dt><dd className="font-semibold tabular-nums">{formatCents(report.split.tax)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-muted">Shipping</dt><dd className="font-semibold tabular-nums">{formatCents(report.split.shipping)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-muted">Other</dt><dd className="font-semibold tabular-nums">{formatCents(report.split.other)}</dd></div>
          </dl>
        </Card>
      </section>
    </>
  );
}
