import { RefundEstimator } from "@/components/refund/RefundEstimator";
import { Section } from "./Section";

export function RefundSection() {
  return (
    <Section id="refund" eyebrow="Refund estimator" title="See a rough idea of your refund" intro="Enter your filing status, income, withholding and dependents.">
      <RefundEstimator />
    </Section>
  );
}
