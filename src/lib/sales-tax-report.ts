// Pure sales-tax and reversal report math: no database, no Stripe, so the totals and CSV are testable.
import type { InvoiceStatus, LineKind, PaymentMethod } from "@prisma/client";
import { formatTaxRatePercent, lineTotalCents, TAXABLE_LINE_KIND } from "./billing";
import { formatBusinessDateTime, isValidDateISO, todayISO } from "./business-time";
import { csvDocument } from "./csv";
import { INVOICE_STATUS, PAYMENT_METHOD } from "./status-display";

/** The largest period the report loads, so a mistyped range cannot exhaust the page. */
export const REPORT_MAX_ROWS = 20_000;
/** How many detail rows the page prints; the CSV carries every loaded row (up to `REPORT_MAX_ROWS`). */
export const REPORT_TABLE_LIMIT = 200;

export type ReportPeriod = { from: string; to: string; error: string | null };

/**
 * The chosen business-time period. Dates are inclusive calendar dates. An empty bound defaults to the
 * current month through today; invalid or reversed dates fall back to that same default with a message,
 * so the page always has a printable period.
 */
export function resolveReportPeriod(
  fromRaw?: string | null,
  toRaw?: string | null,
  today: string = todayISO(),
): ReportPeriod {
  const monthStart = `${today.slice(0, 7)}-01`;
  const from = fromRaw?.trim() || monthStart;
  const to = toRaw?.trim() || today;
  if (!isValidDateISO(from) || !isValidDateISO(to)) {
    return { from: monthStart, to: today, error: "Choose valid From and To dates." };
  }
  if (from > to) {
    return { from: monthStart, to: today, error: "From must be on or before To." };
  }
  return { from, to, error: null };
}

export type ReportLine = {
  kind: LineKind;
  quantity: number;
  unitAmountCents: number;
};

/** Split an invoice's stored pre-tax subtotal into the taxable printing and the exempt services. */
export function reportAmounts(
  items: readonly ReportLine[],
  subtotalCents: number,
): { taxableCents: number; nonTaxableCents: number } {
  let taxable = 0;
  for (const item of items) {
    if (TAXABLE_LINE_KIND[item.kind]) taxable += lineTotalCents(item);
  }
  // Stored totals win over recomputed line arithmetic, in case an invoice was written before a price edit.
  const taxableCents = Math.min(Math.max(0, subtotalCents), Math.max(0, taxable));
  return { taxableCents, nonTaxableCents: Math.max(0, subtotalCents - taxableCents) };
}

export type SalesRecord = {
  invoiceId: string;
  invoiceNumber: string;
  paidAt: Date;
  status: InvoiceStatus;
  currency: string;
  customerName: string;
  paymentMethod: PaymentMethod | null;
  taxRatePpm: number;
  taxableCents: number;
  nonTaxableCents: number;
  taxCents: number;
  totalCents: number;
  receiptNumber: string | null;
};

export type ReversalReason = "Refund" | "Void" | "Card dispute";

/** Why a payment was reversed: a void, a full card-dispute loss, or a staff/Stripe refund. */
export function reversalReasonFor(invoice: { status: InvoiceStatus; disputeLossCents: number }): ReversalReason {
  if (invoice.status === "VOID") return "Void";
  if (invoice.disputeLossCents > 0) return "Card dispute";
  return "Refund";
}

export type ReversalRecord = {
  invoiceId: string;
  invoiceNumber: string;
  receiptNumber: string;
  issuedAt: Date;
  status: InvoiceStatus;
  currency: string;
  customerName: string;
  paymentMethod: PaymentMethod;
  taxRatePpm: number;
  taxableCents: number;
  nonTaxableCents: number;
  taxCents: number;
  totalCents: number;
  reason: ReversalReason;
};

export type TaxRateSummary = {
  ratePpm: number;
  rateLabel: string;
  invoiceCount: number;
  taxableCents: number;
  taxCents: number;
};

export type TaxReportSummary = {
  salesCount: number;
  grossSalesCents: number;
  taxableSalesCents: number;
  nonTaxableSalesCents: number;
  taxCollectedCents: number;
  totalSalesCents: number;
  reversalCount: number;
  reversedSalesCents: number;
  reversedTaxableCents: number;
  reversedNonTaxableCents: number;
  taxReversedCents: number;
  totalReversedCents: number;
  netTaxableSalesCents: number;
  netNonTaxableSalesCents: number;
  netTaxCents: number;
  netTotalCents: number;
  taxByRate: TaxRateSummary[];
};

/** Add payments and refunds/voids for the chosen period. Tax reversed may exceed tax collected. */
export function summarizeTaxReport(
  sales: readonly SalesRecord[],
  reversals: readonly ReversalRecord[],
): TaxReportSummary {
  let grossSalesCents = 0;
  let taxableSalesCents = 0;
  let nonTaxableSalesCents = 0;
  let taxCollectedCents = 0;
  let totalSalesCents = 0;
  const byRate = new Map<number, TaxRateSummary>();

  for (const sale of sales) {
    grossSalesCents += sale.taxableCents + sale.nonTaxableCents;
    taxableSalesCents += sale.taxableCents;
    nonTaxableSalesCents += sale.nonTaxableCents;
    taxCollectedCents += sale.taxCents;
    totalSalesCents += sale.totalCents;

    const rate = byRate.get(sale.taxRatePpm) ?? {
      ratePpm: sale.taxRatePpm,
      rateLabel: `${formatTaxRatePercent(sale.taxRatePpm)}%`,
      invoiceCount: 0,
      taxableCents: 0,
      taxCents: 0,
    };
    rate.invoiceCount += 1;
    rate.taxableCents += sale.taxableCents;
    rate.taxCents += sale.taxCents;
    byRate.set(sale.taxRatePpm, rate);
  }

  let reversedSalesCents = 0;
  let reversedTaxableCents = 0;
  let reversedNonTaxableCents = 0;
  let taxReversedCents = 0;
  let totalReversedCents = 0;
  for (const reversal of reversals) {
    reversedSalesCents += reversal.taxableCents + reversal.nonTaxableCents;
    reversedTaxableCents += reversal.taxableCents;
    reversedNonTaxableCents += reversal.nonTaxableCents;
    taxReversedCents += reversal.taxCents;
    totalReversedCents += reversal.totalCents;
  }

  return {
    salesCount: sales.length,
    grossSalesCents,
    taxableSalesCents,
    nonTaxableSalesCents,
    taxCollectedCents,
    totalSalesCents,
    reversalCount: reversals.length,
    reversedSalesCents,
    reversedTaxableCents,
    reversedNonTaxableCents,
    taxReversedCents,
    totalReversedCents,
    netTaxableSalesCents: taxableSalesCents - reversedTaxableCents,
    netNonTaxableSalesCents: nonTaxableSalesCents - reversedNonTaxableCents,
    netTaxCents: taxCollectedCents - taxReversedCents,
    netTotalCents: totalSalesCents - totalReversedCents,
    taxByRate: [...byRate.values()].sort((a, b) => a.ratePpm - b.ratePpm),
  };
}

export type TaxLedgerRow = {
  type: "Sale" | "Reversal";
  date: Date;
  invoiceNumber: string;
  documentNumber: string;
  customerName: string;
  status: InvoiceStatus;
  paymentMethod: PaymentMethod | null;
  currency: string;
  taxRatePpm: number;
  taxableCents: number;
  nonTaxableCents: number;
  taxCents: number;
  totalCents: number;
  reason: string;
};

/** One date-ordered ledger for the CSV: sales positive, reversals negative. */
export function taxReportLedger(
  sales: readonly SalesRecord[],
  reversals: readonly ReversalRecord[],
): TaxLedgerRow[] {
  const rows: TaxLedgerRow[] = [
    ...sales.map((sale) => ({
      type: "Sale" as const,
      date: sale.paidAt,
      invoiceNumber: sale.invoiceNumber,
      documentNumber: sale.receiptNumber ?? sale.invoiceNumber,
      customerName: sale.customerName,
      status: sale.status,
      paymentMethod: sale.paymentMethod,
      currency: sale.currency,
      taxRatePpm: sale.taxRatePpm,
      taxableCents: sale.taxableCents,
      nonTaxableCents: sale.nonTaxableCents,
      taxCents: sale.taxCents,
      totalCents: sale.totalCents,
      reason: "",
    })),
    ...reversals.map((reversal) => ({
      type: "Reversal" as const,
      date: reversal.issuedAt,
      invoiceNumber: reversal.invoiceNumber,
      documentNumber: reversal.receiptNumber,
      customerName: reversal.customerName,
      status: reversal.status,
      paymentMethod: reversal.paymentMethod,
      currency: reversal.currency,
      taxRatePpm: reversal.taxRatePpm,
      taxableCents: -reversal.taxableCents,
      nonTaxableCents: -reversal.nonTaxableCents,
      taxCents: -reversal.taxCents,
      totalCents: -reversal.totalCents,
      reason: reversal.reason,
    })),
  ];

  const typeOrder = { Sale: 0, Reversal: 1 } as const;
  return rows.sort(
    (a, b) =>
      a.date.getTime() - b.date.getTime() ||
      a.invoiceNumber.localeCompare(b.invoiceNumber) ||
      typeOrder[a.type] - typeOrder[b.type],
  );
}

const LEDGER_HEADER = [
  "Type",
  "Date (New York time)",
  "Invoice",
  "Document",
  "Customer",
  "Invoice status",
  "Payment method",
  "Currency",
  "Tax rate",
  "Taxable sales",
  "Non-taxable sales",
  "Tax",
  "Total",
  "Reason",
] as const;

const dollars = (cents: number) => Math.round(cents) / 100;

/** The downloadable ledger. Amounts are in the invoice currency; reversals are negative. */
export function salesTaxCsv(ledger: readonly TaxLedgerRow[]): string {
  return csvDocument([
    LEDGER_HEADER,
    ...ledger.map((row) => [
      row.type,
      formatBusinessDateTime(row.date),
      row.invoiceNumber,
      row.documentNumber,
      row.customerName,
      INVOICE_STATUS[row.status].label,
      row.paymentMethod ? PAYMENT_METHOD[row.paymentMethod].label : "",
      row.currency.toUpperCase(),
      `${formatTaxRatePercent(row.taxRatePpm)}%`,
      dollars(row.taxableCents),
      dollars(row.nonTaxableCents),
      dollars(row.taxCents),
      dollars(row.totalCents),
      row.reason,
    ]),
  ]);
}
