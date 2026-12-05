import { test } from "node:test";
import assert from "node:assert/strict";
import { csvCell, csvDocument } from "../src/lib/csv";
import {
  reportAmounts,
  resolveReportPeriod,
  reversalReasonFor,
  salesTaxCsv,
  summarizeTaxReport,
  taxReportLedger,
  type ReversalRecord,
  type SalesRecord,
} from "../src/lib/sales-tax-report";

const sale = (overrides: Partial<SalesRecord> = {}): SalesRecord => ({
  invoiceId: "inv_1",
  invoiceNumber: "INV-2026-000001",
  paidAt: new Date("2026-11-01T15:00:00Z"),
  status: "PAID",
  currency: "usd",
  customerName: "Ana Diall",
  paymentMethod: "CARD_IN_STORE",
  taxRatePpm: 88_750,
  taxableCents: 10_000,
  nonTaxableCents: 5_000,
  taxCents: 888,
  totalCents: 15_888,
  receiptNumber: "RCT-2026-000001",
  ...overrides,
});

const reversal = (overrides: Partial<ReversalRecord> = {}): ReversalRecord => ({
  invoiceId: "inv_1",
  invoiceNumber: "INV-2026-000001",
  receiptNumber: "RFD-2026-000001",
  issuedAt: new Date("2026-11-02T15:00:00Z"),
  status: "REFUNDED",
  currency: "usd",
  customerName: "Ana Diall",
  paymentMethod: "CARD_IN_STORE",
  taxRatePpm: 88_750,
  taxableCents: 10_000,
  nonTaxableCents: 5_000,
  taxCents: 888,
  totalCents: 15_888,
  reason: "Refund",
  ...overrides,
});

test("a report period defaults to this month and rejects bad or reversed dates", () => {
  assert.deepEqual(resolveReportPeriod(undefined, undefined, "2026-12-04"), {
    from: "2026-12-01",
    to: "2026-12-04",
    error: null,
  });
  assert.deepEqual(resolveReportPeriod(" 2026-01-15 ", "2026-02-01", "2026-12-04"), {
    from: "2026-01-15",
    to: "2026-02-01",
    error: null,
  });
  assert.equal(resolveReportPeriod("2026-02-30", "2026-03-01", "2026-12-04").error, "Choose valid From and To dates.");
  assert.equal(resolveReportPeriod("2026-11-10", "2026-11-01", "2026-12-04").error, "From must be on or before To.");
  assert.equal(resolveReportPeriod("2028-02-29", "2028-03-01", "2026-12-04").error, null);
  assert.equal(resolveReportPeriod("2028-03-01", "2028-02-29", "2026-12-04").error, "From must be on or before To.");
});

test("only printing is taxable, and stored totals cap the line arithmetic", () => {
  const cases = [
    { items: [{ kind: "PRINTING" as const, quantity: 1, unitAmountCents: 10_000 }, { kind: "TAX_SERVICE" as const, quantity: 1, unitAmountCents: 5_000 }], subtotal: 15_000, taxable: 10_000, nonTaxable: 5_000 },
    { items: [{ kind: "SHIPPING" as const, quantity: 2, unitAmountCents: 2_500 }], subtotal: 5_000, taxable: 0, nonTaxable: 5_000 },
    { items: [{ kind: "PRINTING" as const, quantity: 3, unitAmountCents: 2_000 }], subtotal: 5_000, taxable: 5_000, nonTaxable: 0 },
    { items: [{ kind: "PRINTING" as const, quantity: 3, unitAmountCents: 2_000 }], subtotal: 4_000, taxable: 4_000, nonTaxable: 0 },
  ];

  for (const item of cases) {
    assert.deepEqual(reportAmounts(item.items, item.subtotal), {
      taxableCents: item.taxable,
      nonTaxableCents: item.nonTaxable,
    });
  }
});

test("the summary nets reversals against paid sales and groups sales by rate", () => {
  const summary = summarizeTaxReport(
    [sale(), sale({ invoiceId: "inv_2", invoiceNumber: "INV-2026-000002", taxRatePpm: 0, taxableCents: 0, nonTaxableCents: 2_500, taxCents: 0, totalCents: 2_500 })],
    [reversal()],
  );

  assert.equal(summary.salesCount, 2);
  assert.equal(summary.grossSalesCents, 17_500);
  assert.equal(summary.taxableSalesCents, 10_000);
  assert.equal(summary.nonTaxableSalesCents, 7_500);
  assert.equal(summary.taxCollectedCents, 888);
  assert.equal(summary.totalSalesCents, 18_388);
  assert.equal(summary.reversalCount, 1);
  assert.equal(summary.reversedSalesCents, 15_000);
  assert.equal(summary.reversedTaxableCents, 10_000);
  assert.equal(summary.taxReversedCents, 888);
  assert.equal(summary.totalReversedCents, 15_888);
  assert.equal(summary.netTaxCents, 0);
  assert.equal(summary.netTaxableSalesCents, 0);
  assert.equal(summary.netNonTaxableSalesCents, 2_500);
  assert.equal(summary.netTotalCents, 2_500);
  assert.deepEqual(summary.taxByRate, [
    { ratePpm: 0, rateLabel: "0%", invoiceCount: 1, taxableCents: 0, taxCents: 0 },
    { ratePpm: 88_750, rateLabel: "8.875%", invoiceCount: 1, taxableCents: 10_000, taxCents: 888 },
  ]);
});

test("a reversal is labelled void, card dispute, or refund in that order", () => {
  assert.equal(reversalReasonFor({ status: "VOID", disputeLossCents: 15_000 }), "Void");
  assert.equal(reversalReasonFor({ status: "REFUNDED", disputeLossCents: 15_000 }), "Card dispute");
  assert.equal(reversalReasonFor({ status: "REFUNDED", disputeLossCents: 0 }), "Refund");
});

test("the CSV ledger is date ordered, negative on reversals, and formula-safe", () => {
  const ledger = taxReportLedger(
    [sale({ paidAt: new Date("2026-11-03T15:00:00Z"), customerName: "=EVIL()" }), sale({ invoiceId: "inv_3", invoiceNumber: "INV-2026-000003", paidAt: new Date("2026-11-01T15:00:00Z") })],
    [reversal()],
  );

  assert.deepEqual(ledger.map((row) => row.type), ["Sale", "Reversal", "Sale"]);
  assert.equal(ledger[1]?.taxableCents, -10_000);
  assert.equal(ledger[1]?.taxCents, -888);
  assert.equal(ledger[1]?.totalCents, -15_888);

  const csv = salesTaxCsv(ledger);
  assert.ok(csv.startsWith("\uFEFF"), "Excel needs a BOM");
  assert.ok(csv.includes('"Taxable sales"'));
  assert.ok(csv.includes('"Reversal"'));
  assert.ok(csv.includes('"\'=EVIL()"'), "a customer name cannot become a formula");
  assert.ok(csv.includes("-100"), "a reversal exports as a negative amount");
  assert.ok(csv.includes("-8.88"));

  assert.equal(csvCell("Ana, \"Ana\""), '"Ana, ""Ana"""');
  assert.equal(csvCell(-1_250), "-1250");
  assert.equal(csvCell(null), "");
  assert.ok(csvDocument([["A"]]).startsWith("\uFEFF"));
});
