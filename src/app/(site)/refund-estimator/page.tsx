import type { Metadata } from "next";
import Link from "next/link";
import { RefundEstimator } from "@/components/refund/RefundEstimator";
import { FeeTransparency } from "@/components/site/FeeTransparency";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { TAX_FIGURES } from "@/lib/refund-estimator";

export const metadata: Metadata = {
  title: "Tax Refund Estimator",
  description: "Get a quick estimate of your federal tax refund from your filing status, income, withholding and children.",
};

const inlineLink = "font-semibold text-navy underline underline-offset-4 hover:text-signal-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal";

export default function RefundEstimatorPage() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-10 px-4 py-10 sm:px-6">
      <PageHeader
        title="Tax refund estimator"
        description={`A quick federal estimate using tax year ${TAX_FIGURES.taxYear} rules. Your exact refund depends on your full situation.`}
      />
      <RefundEstimator />

      <Card className="bg-mist">
        <h2 className="font-display text-2xl font-extrabold text-navy">How to read this estimate</h2>
        <ul className="mt-3 space-y-2 text-ink">
          <li>
            It is a federal-only calculation from the figures for tax year {TAX_FIGURES.taxYear}: the standard
            deduction, the tax brackets and the Child Tax Credit. It leaves out the Earned Income Tax Credit, New York
            State and city tax, self-employment tax, and any other credit or deduction.
          </li>
          <li>
            It runs in your browser. Nothing you type is sent to us or saved, so we have not seen it and cannot file from
            it.
          </li>
          <li>
            The result is a planning figure, not a promise or an offer: it depends on your documents and your full tax
            situation, and the IRS decides both the amount and the timing of any refund.
          </li>
          <li>
            Our preparation fee is separate from the refund estimate and is listed on the{" "}
            <Link href="/pricing" className={inlineLink}>
              pricing page
            </Link>
            . We confirm the final price before we begin.
          </li>
          <li>
            Ready for a real number? Bring your photo ID, W-2s and 1099s, last year&rsquo;s return and any IRS letters —{" "}
            <Link href="/faq#bring" className={inlineLink}>
              the full list is in our FAQ
            </Link>
            .
          </li>
        </ul>
        <p className="mt-3 text-sm text-ink-muted">{DISCLAIMERS.refundEstimate}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <ButtonLink href="/book">Book an appointment</ButtonLink>
          <ButtonLink href="/pricing" variant="secondary">
            See our prices
          </ButtonLink>
        </div>
      </Card>

      <FeeTransparency />
    </div>
  );
}
