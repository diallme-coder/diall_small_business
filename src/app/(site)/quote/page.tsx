import type { Metadata } from "next";
import { QuoteCalculator } from "@/components/shipping/QuoteCalculator";
import { getBusiness } from "@/lib/business-settings";

export const metadata: Metadata = {
  title: "Shipping Quote",
  description: "Get an instant shipping estimate for FedEx, UPS, USPS and DHL, then request an exact quote from our office.",
};

export default async function QuotePage() {
  const { address } = await getBusiness();
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Shipping Quote</h1>
        <p className="text-ink-muted">
          Enter your package details for an instant estimate across carriers. Then send us a request and our office will confirm an exact price.
        </p>
      </header>
      <QuoteCalculator defaultFromZip={address.zip} />
    </div>
  );
}
