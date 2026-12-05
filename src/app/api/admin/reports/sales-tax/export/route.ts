import { logOutput } from "@/lib/activity";
import { getStaffForApi } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { loadSalesTaxReport } from "@/lib/sales-tax-report-data";
import { resolveReportPeriod, salesTaxCsv, taxReportLedger } from "@/lib/sales-tax-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Staff only: the sales-tax and reversals ledger for a chosen New York calendar period. */
export async function GET(request: Request) {
  const staff = await getStaffForApi();
  if (!staff) return jsonError(403, "Staff only.");

  const url = new URL(request.url);
  const period = resolveReportPeriod(url.searchParams.get("from"), url.searchParams.get("to"));
  if (period.error) return jsonError(400, period.error);

  const report = await loadSalesTaxReport(period.from, period.to);
  const ledger = taxReportLedger(report.sales, report.reversals);
  const csv = salesTaxCsv(ledger);

  await logOutput(
    staff,
    "billing",
    "billing.sales_tax_report_exported",
    `Downloaded the sales-tax and reversals report for ${period.from} to ${period.to} (${ledger.length} rows)`,
    undefined,
    {
      from: period.from,
      to: period.to,
      rows: ledger.length,
      sales: report.sales.length,
      reversals: report.reversals.length,
      truncated: report.salesTruncated || report.reversalsTruncated,
    },
  );

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sales-tax-reversals-${period.from}-to-${period.to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
