import "server-only";
import type { InvoiceStatus, Prisma } from "@prisma/client";
import { businessDayRange } from "./business-time";
import { customerDisplayName } from "./customers";
import { db } from "./db";
import {
  REPORT_MAX_ROWS,
  reportAmounts,
  reversalReasonFor,
  summarizeTaxReport,
  type ReversalRecord,
  type SalesRecord,
  type TaxReportSummary,
} from "./sales-tax-report";

const REPORTED_STATUSES: InvoiceStatus[] = ["PAID", "DISPUTED", "REFUNDED", "VOID"];

const itemSelect = { kind: true, quantity: true, unitAmountCents: true } satisfies Prisma.InvoiceItemSelect;
const customerSelect = { firstName: true, lastName: true } satisfies Prisma.CustomerSelect;

export type SalesTaxReport = {
  from: string;
  to: string;
  sales: SalesRecord[];
  reversals: ReversalRecord[];
  summary: TaxReportSummary;
  salesTruncated: boolean;
  reversalsTruncated: boolean;
};

/**
 * Payments booked in the period and refunds/voids issued in it. Sales include invoices that were later
 * refunded, so a refund in the same period nets to zero instead of disappearing from both sides.
 */
export async function loadSalesTaxReport(from: string, to: string): Promise<SalesTaxReport> {
  const range = businessDayRange(from, to);

  const [saleRows, reversalRows] = await Promise.all([
    db.invoice.findMany({
      where: { paidAt: range, status: { in: REPORTED_STATUSES } },
      select: {
        id: true,
        number: true,
        paidAt: true,
        status: true,
        currency: true,
        paymentMethod: true,
        subtotalCents: true,
        taxRatePpm: true,
        taxCents: true,
        totalCents: true,
        customer: { select: customerSelect },
        items: { select: itemSelect },
        receipts: { where: { kind: "PAYMENT" }, orderBy: { issuedAt: "asc" }, take: 1, select: { number: true } },
      },
      orderBy: [{ paidAt: "asc" }, { number: "asc" }],
      take: REPORT_MAX_ROWS + 1,
    }),
    db.receipt.findMany({
      where: { kind: "REVERSAL", issuedAt: range },
      select: {
        number: true,
        issuedAt: true,
        paymentMethod: true,
        invoice: {
          select: {
            id: true,
            number: true,
            status: true,
            currency: true,
            taxRatePpm: true,
            taxCents: true,
            totalCents: true,
            disputeLossCents: true,
            subtotalCents: true,
            customer: { select: customerSelect },
            items: { select: itemSelect },
          },
        },
      },
      orderBy: [{ issuedAt: "asc" }, { number: "asc" }],
      take: REPORT_MAX_ROWS + 1,
    }),
  ]);

  const salesTruncated = saleRows.length > REPORT_MAX_ROWS;
  const reversalsTruncated = reversalRows.length > REPORT_MAX_ROWS;
  const sales = saleRows
    .slice(0, REPORT_MAX_ROWS)
    .filter((row): row is typeof row & { paidAt: Date } => row.paidAt !== null)
    .map((row): SalesRecord => {
      const amounts = reportAmounts(row.items, row.subtotalCents);
      return {
        invoiceId: row.id,
        invoiceNumber: row.number,
        paidAt: row.paidAt,
        status: row.status,
        currency: row.currency,
        customerName: customerDisplayName(row.customer),
        paymentMethod: row.paymentMethod,
        taxRatePpm: row.taxRatePpm,
        taxableCents: amounts.taxableCents,
        nonTaxableCents: amounts.nonTaxableCents,
        taxCents: row.taxCents,
        totalCents: row.totalCents,
        receiptNumber: row.receipts[0]?.number ?? null,
      };
    });
  const reversals = reversalRows.slice(0, REPORT_MAX_ROWS).map((row): ReversalRecord => {
    const amounts = reportAmounts(row.invoice.items, row.invoice.subtotalCents);
    return {
      invoiceId: row.invoice.id,
      invoiceNumber: row.invoice.number,
      receiptNumber: row.number,
      issuedAt: row.issuedAt,
      status: row.invoice.status,
      currency: row.invoice.currency,
      customerName: customerDisplayName(row.invoice.customer),
      paymentMethod: row.paymentMethod,
      taxRatePpm: row.invoice.taxRatePpm,
      taxableCents: amounts.taxableCents,
      nonTaxableCents: amounts.nonTaxableCents,
      taxCents: row.invoice.taxCents,
      totalCents: row.invoice.totalCents,
      reason: reversalReasonFor(row.invoice),
    };
  });

  return {
    from,
    to,
    sales,
    reversals,
    summary: summarizeTaxReport(sales, reversals),
    salesTruncated,
    reversalsTruncated,
  };
}
