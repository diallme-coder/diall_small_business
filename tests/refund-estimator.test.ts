// Expected values hand-checked against IRS Rev. Proc. 2025-32 (tax year 2026):
// standard deduction Single $16,100 / MFJ $32,200 / HoH $24,150; 10% and 12% brackets;
// Child Tax Credit $2,200, refundable up to $1,700, phase-out $50 per $1,000 over $200k/$400k.
import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateRefund, TAX_FIGURES } from "../src/lib/refund-estimator";

const dollars = (n: number) => n * 100;

test("uses tax year 2026 figures", () => {
  assert.equal(TAX_FIGURES.taxYear, 2026);
});

test("single, $50,000 wages, $6,000 withheld, no children → $2,180 refund", () => {
  const r = estimateRefund({ filingStatus: "SINGLE", wagesCents: dollars(50_000), withheldCents: dollars(6_000), children: 0 });
  assert.equal(r.taxableIncomeCents, dollars(33_900));
  assert.equal(r.taxBeforeCreditsCents, dollars(3_820));
  assert.equal(r.balanceCents, dollars(2_180));
});

test("married jointly, $60,000, $3,000 withheld, 2 children → $4,560 refund", () => {
  const r = estimateRefund({ filingStatus: "MARRIED_JOINTLY", wagesCents: dollars(60_000), withheldCents: dollars(3_000), children: 2 });
  assert.equal(r.taxBeforeCreditsCents, dollars(2_840));
  assert.equal(r.taxAfterCreditsCents, 0);
  assert.equal(r.refundableCreditCents, dollars(1_560));
  assert.equal(r.balanceCents, dollars(4_560));
});

test("head of household, $20,000, nothing withheld, 1 child → refundable credit capped at $1,700", () => {
  const r = estimateRefund({ filingStatus: "HEAD_OF_HOUSEHOLD", wagesCents: dollars(20_000), withheldCents: 0, children: 1 });
  assert.equal(r.taxableIncomeCents, 0);
  assert.equal(r.refundableCreditCents, dollars(1_700));
  assert.equal(r.balanceCents, dollars(1_700));
});

test("single, $210,500, 1 child → credit phased down to $1,650", () => {
  const r = estimateRefund({ filingStatus: "SINGLE", wagesCents: dollars(210_500), withheldCents: 0, children: 1 });
  assert.equal(r.childTaxCreditCents, dollars(1_650));
});

test("owing tax shows as a negative balance", () => {
  const r = estimateRefund({ filingStatus: "SINGLE", wagesCents: dollars(50_000), withheldCents: 0, children: 0 });
  assert.ok(r.balanceCents < 0);
});
