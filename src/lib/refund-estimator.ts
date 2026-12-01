// Pure federal refund estimate. Money is integer cents. No I/O.

export type FilingStatus = "SINGLE" | "MARRIED_JOINTLY" | "MARRIED_SEPARATELY" | "HEAD_OF_HOUSEHOLD";

export const FILING_STATUS_LABELS: Record<FilingStatus, string> = {
  SINGLE: "Single",
  MARRIED_JOINTLY: "Married filing jointly",
  MARRIED_SEPARATELY: "Married filing separately",
  HEAD_OF_HOUSEHOLD: "Head of household",
};

export const MAX_CHILDREN = 10;

/** Upper edge of each bracket in whole dollars (null = no limit) and its rate in percent. */
type Bracket = { upTo: number | null; ratePercent: number };

/**
 * Federal figures for the tax year being prepared next, in whole dollars.
 * Tax year 2026 (returns filed in 2027), as set by Rev. Proc. 2025-32 after the
 * One, Big, Beautiful Bill Act (Public Law 119-21). Re-verify every figure each autumn.
 */
export const TAX_FIGURES = {
  taxYear: 2026,
  // Rev. Proc. 2025-32 section 4.14 — https://www.irs.gov/pub/irs-drop/rp-25-32.pdf
  standardDeduction: {
    SINGLE: 16_100,
    MARRIED_JOINTLY: 32_200,
    MARRIED_SEPARATELY: 16_100,
    HEAD_OF_HOUSEHOLD: 24_150,
  },
  // Rev. Proc. 2025-32 section 4.01 — https://www.irs.gov/pub/irs-drop/rp-25-32.pdf
  brackets: {
    SINGLE: [
      { upTo: 12_400, ratePercent: 10 },
      { upTo: 50_400, ratePercent: 12 },
      { upTo: 105_700, ratePercent: 22 },
      { upTo: 201_775, ratePercent: 24 },
      { upTo: 256_225, ratePercent: 32 },
      { upTo: 640_600, ratePercent: 35 },
      { upTo: null, ratePercent: 37 },
    ],
    MARRIED_JOINTLY: [
      { upTo: 24_800, ratePercent: 10 },
      { upTo: 100_800, ratePercent: 12 },
      { upTo: 211_400, ratePercent: 22 },
      { upTo: 403_550, ratePercent: 24 },
      { upTo: 512_450, ratePercent: 32 },
      { upTo: 768_700, ratePercent: 35 },
      { upTo: null, ratePercent: 37 },
    ],
    MARRIED_SEPARATELY: [
      { upTo: 12_400, ratePercent: 10 },
      { upTo: 50_400, ratePercent: 12 },
      { upTo: 105_700, ratePercent: 22 },
      { upTo: 201_775, ratePercent: 24 },
      { upTo: 256_225, ratePercent: 32 },
      { upTo: 384_350, ratePercent: 35 },
      { upTo: null, ratePercent: 37 },
    ],
    HEAD_OF_HOUSEHOLD: [
      { upTo: 17_700, ratePercent: 10 },
      { upTo: 67_450, ratePercent: 12 },
      { upTo: 105_700, ratePercent: 22 },
      { upTo: 201_750, ratePercent: 24 },
      { upTo: 256_200, ratePercent: 32 },
      { upTo: 640_600, ratePercent: 35 },
      { upTo: null, ratePercent: 37 },
    ],
  } satisfies Record<FilingStatus, Bracket[]>,
  childTaxCredit: {
    // Rev. Proc. 2025-32 section 4.05 — https://www.irs.gov/pub/irs-drop/rp-25-32.pdf
    perChild: 2_200,
    refundableCapPerChild: 1_700,
    // IRC section 24(b), (d); IRS — https://www.irs.gov/credits-deductions/individuals/child-tax-credit
    phaseOutStartJoint: 400_000,
    phaseOutStartOther: 200_000,
    phaseOutDollarsPerThousand: 50,
    refundableEarnedIncomeFloor: 2_500,
    refundableEarnedIncomeRatePercent: 15,
  },
} as const;

export type RefundInput = {
  filingStatus: FilingStatus;
  wagesCents: number;
  withheldCents: number;
  /** Children under 17 who have a Social Security number valid for work. */
  children: number;
};

export type RefundEstimate = {
  standardDeductionCents: number;
  taxableIncomeCents: number;
  taxBeforeCreditsCents: number;
  childTaxCreditCents: number;
  /** Part of the credit that reduces tax owed (never below zero tax). */
  creditAppliedToTaxCents: number;
  /** Part of the credit paid out even when no tax is owed. */
  refundableCreditCents: number;
  taxAfterCreditsCents: number;
  withheldCents: number;
  /** Positive = refund, negative = amount owed. */
  balanceCents: number;
};

const dollarsToCents = (dollars: number): number => dollars * 100;
const percentOf = (cents: number, percent: number): number => Math.round((cents * percent) / 100);

export function taxOnBrackets(taxableIncomeCents: number, brackets: readonly Bracket[]): number {
  let tax = 0;
  let floor = 0;
  for (const { upTo, ratePercent } of brackets) {
    const ceiling = upTo === null ? Infinity : dollarsToCents(upTo);
    if (taxableIncomeCents <= floor) break;
    tax += percentOf(Math.min(taxableIncomeCents, ceiling) - floor, ratePercent);
    floor = ceiling;
  }
  return tax;
}

/** Credit after the income phase-out: $50 off per $1,000 (or part of $1,000) over the threshold. */
function childTaxCreditAfterPhaseOut(input: RefundInput): number {
  const f = TAX_FIGURES.childTaxCredit;
  const full = dollarsToCents(f.perChild) * input.children;
  const start = dollarsToCents(input.filingStatus === "MARRIED_JOINTLY" ? f.phaseOutStartJoint : f.phaseOutStartOther);
  const over = Math.max(0, input.wagesCents - start);
  const reduction = Math.ceil(over / dollarsToCents(1_000)) * dollarsToCents(f.phaseOutDollarsPerThousand);
  return Math.max(0, full - reduction);
}

function refundableLimit(input: RefundInput): number {
  const f = TAX_FIGURES.childTaxCredit;
  const perChildCap = dollarsToCents(f.refundableCapPerChild) * input.children;
  const earnedBasedCap = percentOf(
    Math.max(0, input.wagesCents - dollarsToCents(f.refundableEarnedIncomeFloor)),
    f.refundableEarnedIncomeRatePercent,
  );
  return Math.min(perChildCap, earnedBasedCap);
}

export function estimateRefund(input: RefundInput): RefundEstimate {
  const standardDeductionCents = dollarsToCents(TAX_FIGURES.standardDeduction[input.filingStatus]);
  const taxableIncomeCents = Math.max(0, input.wagesCents - standardDeductionCents);
  const taxBeforeCreditsCents = taxOnBrackets(taxableIncomeCents, TAX_FIGURES.brackets[input.filingStatus]);

  const childTaxCreditCents = childTaxCreditAfterPhaseOut(input);
  const creditAppliedToTaxCents = Math.min(childTaxCreditCents, taxBeforeCreditsCents);
  const refundableCreditCents = Math.min(childTaxCreditCents - creditAppliedToTaxCents, refundableLimit(input));
  const taxAfterCreditsCents = taxBeforeCreditsCents - creditAppliedToTaxCents;

  return {
    standardDeductionCents,
    taxableIncomeCents,
    taxBeforeCreditsCents,
    childTaxCreditCents,
    creditAppliedToTaxCents,
    refundableCreditCents,
    taxAfterCreditsCents,
    withheldCents: input.withheldCents,
    balanceCents: input.withheldCents + refundableCreditCents - taxAfterCreditsCents,
  };
}
