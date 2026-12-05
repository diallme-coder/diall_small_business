import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Button, Card, EmptyState, Field, Input, Notice, PageHeader, TableWrap, buttonClass } from "@/components/ui";
import { StatCard } from "@/components/shell/StatCard";
import { StatusBadge } from "@/components/billing/StatusBadge";
import { requireStaff } from "@/lib/auth";
import { formatTaxRatePercent } from "@/lib/billing";
import { formatBusinessDate, formatBusinessDateISO, todayISO } from "@/lib/business-time";
import { formatCents } from "@/lib/money";
import { loadSalesTaxReport } from "@/lib/sales-tax-report-data";
import { REPORT_MAX_ROWS, REPORT_TABLE_LIMIT, resolveReportPeriod } from "@/lib/sales-tax-report";

export const metadata: Metadata = { title: "Sales tax & reversals" };
export const dynamic = "force-dynamic";

const firstParam = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function SalesTaxReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  const params = await searchParams;
  const period = resolveReportPeriod(firstParam(params.from), firstParam(params.to));
  const report = period.error ? null : await loadSalesTaxReport(period.from, period.to);
  const today = todayISO();
  const periodLabel =
    period.from === period.to
      ? formatBusinessDateISO(period.from)
      : `${formatBusinessDateISO(period.from)} – ${formatBusinessDateISO(period.to)}`;
  const exportHref = `/api/admin/reports/sales-tax/export?from=${period.from}&to=${period.to}`;
  const reportCurrency = report?.sales[0]?.currency ?? report?.reversals[0]?.currency ?? "usd";

  return (
    <>
      <PageHeader
        title="Sales tax & reversals"
        description="Tax charged on payments and returned by refunds or voids. Dates follow New York time."
        actions={
          report ? (
            <a href={exportHref} className={buttonClass("secondary")}>
              Download CSV
            </a>
          ) : undefined
        }
      />

      <form
        method="get"
        className="mb-6 grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[10rem_10rem_auto] lg:items-end"
      >
        <Field id="from" label="From">
          <Input id="from" name="from" type="date" defaultValue={period.from} max={today} />
        </Field>
        <Field id="to" label="To">
          <Input id="to" name="to" type="date" defaultValue={period.to} min={period.from} max={today} />
        </Field>
        <Button type="submit">Show report</Button>
      </form>

      {period.error && <Notice tone="warning">{period.error} Choose the dates again.</Notice>}

      {!report ? (
        <EmptyState title="Choose a valid period">Pick a From and To date, then show the report.</EmptyState>
      ) : (
        <>
          <p className="mb-4 text-sm text-ink-muted">
            <span className="font-semibold text-ink">{periodLabel}</span> · payments and reversals in this period
          </p>

          <section aria-label="Tax totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Tax collected" value={formatCents(report.summary.taxCollectedCents, reportCurrency)}>
              <p>
                {report.summary.salesCount.toLocaleString("en-US")} paid invoice{report.summary.salesCount === 1 ? "" : "s"}
              </p>
              <p>{formatCents(report.summary.grossSalesCents, reportCurrency)} gross sales</p>
            </StatCard>
            <StatCard label="Tax reversed" value={formatCents(report.summary.taxReversedCents, reportCurrency)}>
              <p>
                {report.summary.reversalCount.toLocaleString("en-US")} full refund{report.summary.reversalCount === 1 ? "" : "s"} or void{report.summary.reversalCount === 1 ? "" : "s"}
              </p>
              <p>{formatCents(report.summary.totalReversedCents, reportCurrency)} returned</p>
            </StatCard>
            <StatCard label="Net tax" value={formatCents(report.summary.netTaxCents, reportCurrency)}>
              <p>Collected minus reversed</p>
            </StatCard>
            <StatCard label="Taxable sales" value={formatCents(report.summary.taxableSalesCents, reportCurrency)}>
              <p>{formatCents(report.summary.netTaxableSalesCents, reportCurrency)} after reversals</p>
            </StatCard>
          </section>

          {(report.salesTruncated || report.reversalsTruncated) && (
            <div className="mt-4">
              <Notice tone="warning">
                This period has more than {REPORT_MAX_ROWS.toLocaleString("en-US")} records. The totals and CSV cover the
                first {REPORT_MAX_ROWS.toLocaleString("en-US")}; narrow the dates for a complete report.
              </Notice>
            </div>
          )}

          <div className="mt-4">
            <Notice tone="info">
              Tax collected is the tax on invoices paid in this period. Tax reversed is the tax on full refunds and
              voids issued in this period, including refunds of earlier sales. Partial refunds and open disputes stay on
              the invoice and are not counted as reversals. Net tax is the difference; this report is for bookkeeping, not
              a filed return.
            </Notice>
          </div>

          <Card className="mt-8">
            <h2 className="text-lg font-bold text-ink">Sales by tax rate</h2>
            <p className="mt-1 text-sm text-ink-muted">Payments in this period, grouped by the rate stored on the invoice.</p>
            {report.summary.taxByRate.length === 0 ? (
              <p className="mt-4 text-sm text-ink-muted">No paid sales in this period.</p>
            ) : (
              <div className="mt-4">
                <TableWrap>
                  <table className="w-full min-w-[32rem] text-left text-sm">
                    <thead className="border-b border-line bg-mist text-xs uppercase text-ink-muted">
                      <tr>
                        <th scope="col" className="px-4 py-3">Rate</th>
                        <th scope="col" className="px-4 py-3">Payments</th>
                        <th scope="col" className="px-4 py-3 text-right">Taxable sales</th>
                        <th scope="col" className="px-4 py-3 text-right">Tax</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {report.summary.taxByRate.map((rate) => (
                        <tr key={rate.ratePpm}>
                          <td className="px-4 py-3 font-semibold text-ink">{rate.rateLabel}</td>
                          <td className="px-4 py-3 tabular-nums">{rate.invoiceCount.toLocaleString("en-US")}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{formatCents(rate.taxableCents, reportCurrency)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{formatCents(rate.taxCents, reportCurrency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableWrap>
              </div>
            )}
          </Card>

          <Card className="mt-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">Payments in the period</h2>
                <p className="mt-1 text-sm text-ink-muted">Paid invoices, including ones later refunded or voided.</p>
              </div>
              <p className="text-sm text-ink-muted">
                {report.summary.salesCount.toLocaleString("en-US")} payment{report.summary.salesCount === 1 ? "" : "s"} ·{" "}
                {report.summary.reversalCount.toLocaleString("en-US")} reversal{report.summary.reversalCount === 1 ? "" : "s"}
              </p>
            </div>

            {report.sales.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="No payments in this period">Try a wider date range.</EmptyState>
              </div>
            ) : (
              <>
                <div className="mt-4">
                  <TableWrap>
                    <table className="w-full min-w-[68rem] text-left text-sm">
                      <thead className="border-b border-line bg-mist text-xs uppercase text-ink-muted">
                        <tr>
                          <th scope="col" className="px-4 py-3">Date</th>
                          <th scope="col" className="px-4 py-3">Invoice</th>
                          <th scope="col" className="px-4 py-3">Customer</th>
                          <th scope="col" className="px-4 py-3">Rate</th>
                          <th scope="col" className="px-4 py-3 text-right">Taxable</th>
                          <th scope="col" className="px-4 py-3 text-right">Non-taxable</th>
                          <th scope="col" className="px-4 py-3 text-right">Tax</th>
                          <th scope="col" className="px-4 py-3 text-right">Total</th>
                          <th scope="col" className="px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {report.sales.slice(0, REPORT_TABLE_LIMIT).map((sale) => (
                          <tr key={sale.invoiceId}>
                            <td className="px-4 py-3 whitespace-nowrap">{formatBusinessDate(sale.paidAt)}</td>
                            <td className="px-4 py-3 font-semibold">
                              <Link href={`/admin/billing/${sale.invoiceId}`} className="text-navy underline-offset-2 hover:underline">
                                {sale.invoiceNumber}
                              </Link>
                            </td>
                            <td className="px-4 py-3">{sale.customerName}</td>
                            <td className="px-4 py-3 whitespace-nowrap">{formatTaxRatePercent(sale.taxRatePpm)}%</td>
                            <td className="px-4 py-3 text-right tabular-nums">{formatCents(sale.taxableCents, sale.currency)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{formatCents(sale.nonTaxableCents, sale.currency)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{formatCents(sale.taxCents, sale.currency)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{formatCents(sale.totalCents, sale.currency)}</td>
                            <td className="px-4 py-3"><StatusBadge status={sale.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableWrap>
                </div>
                {report.sales.length > REPORT_TABLE_LIMIT && (
                  <p className="mt-3 text-sm text-ink-muted">
                    Showing the first {REPORT_TABLE_LIMIT.toLocaleString("en-US")} of {report.sales.length.toLocaleString("en-US")} payments. Download the CSV for the full period.
                  </p>
                )}
              </>
            )}
          </Card>

          <Card className="mt-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">Reversals in the period</h2>
                <p className="mt-1 text-sm text-ink-muted">Full refunds and voids issued in this period, including ones for earlier sales.</p>
              </div>
              <p className="text-sm text-ink-muted">{formatCents(report.summary.taxReversedCents, reportCurrency)} tax reversed</p>
            </div>

            {report.reversals.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="No reversals in this period">Full refunds and voids appear here when they are issued. Partial refunds stay on the invoice.</EmptyState>
              </div>
            ) : (
              <>
                <div className="mt-4">
                  <TableWrap>
                    <table className="w-full min-w-[56rem] text-left text-sm">
                      <thead className="border-b border-line bg-mist text-xs uppercase text-ink-muted">
                        <tr>
                          <th scope="col" className="px-4 py-3">Date</th>
                          <th scope="col" className="px-4 py-3">Refund receipt</th>
                          <th scope="col" className="px-4 py-3">Invoice</th>
                          <th scope="col" className="px-4 py-3">Customer</th>
                          <th scope="col" className="px-4 py-3">Reason</th>
                          <th scope="col" className="px-4 py-3 text-right">Tax reversed</th>
                          <th scope="col" className="px-4 py-3 text-right">Total reversed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {report.reversals.slice(0, REPORT_TABLE_LIMIT).map((reversal) => (
                          <tr key={reversal.receiptNumber}>
                            <td className="px-4 py-3 whitespace-nowrap">{formatBusinessDate(reversal.issuedAt)}</td>
                            <td className="px-4 py-3 font-semibold">
                              <Link href={`/admin/billing/${reversal.invoiceId}`} className="text-navy underline-offset-2 hover:underline">
                                {reversal.receiptNumber}
                              </Link>
                            </td>
                            <td className="px-4 py-3">{reversal.invoiceNumber}</td>
                            <td className="px-4 py-3">{reversal.customerName}</td>
                            <td className="px-4 py-3">
                              <Badge tone={reversal.reason === "Card dispute" ? "danger" : "neutral"}>{reversal.reason}</Badge>
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">{formatCents(reversal.taxCents, reversal.currency)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{formatCents(reversal.totalCents, reversal.currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableWrap>
                </div>
                {report.reversals.length > REPORT_TABLE_LIMIT && (
                  <p className="mt-3 text-sm text-ink-muted">
                    Showing the first {REPORT_TABLE_LIMIT.toLocaleString("en-US")} of {report.reversals.length.toLocaleString("en-US")} reversals. Download the CSV for the full period.
                  </p>
                )}
              </>
            )}
          </Card>
        </>
      )}
    </>
  );
}
