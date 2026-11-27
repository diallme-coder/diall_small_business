import type { Metadata } from "next";
import { RefundEstimator } from "@/components/refund/RefundEstimator";
import { PageHeader } from "@/components/ui";
import { TAX_FIGURES } from "@/lib/refund-estimator";

export const metadata: Metadata = {
  title: "Tax Refund Estimator",
  description: "Get a quick estimate of your federal tax refund from your filing status, income, withholding and children.",
};

export default function RefundEstimatorPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Tax refund estimator"
        description={`A quick federal estimate using tax year ${TAX_FIGURES.taxYear} rules. Your exact refund depends on your full situation.`}
      />
      <RefundEstimator />
    </div>
  );
}
