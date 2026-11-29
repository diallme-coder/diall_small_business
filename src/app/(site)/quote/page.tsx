import type { Metadata } from "next";
import { QuoteCalculator } from "@/components/shipping/QuoteCalculator";
import { getBusiness } from "@/lib/business-settings";

export const metadata: Metadata = {
  title: "Shipping to Niger",
  description: "Price a package between the United States and Niger, then ask our office to confirm.",
};

export default async function QuotePage() {
  const business = await getBusiness();
  if (!business.services.shipping) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-10">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Shipping</h1>
        <p className="text-ink-muted">
          We are not taking new shipments right now. To follow a package you already sent, <a href="/track" className="font-semibold text-navy underline">track it here</a> or call us at {business.phone}.
        </p>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Shipping: United States ⇄ Niger</h1>
        <p className="text-ink-muted">
          Drop off your package at our Bronx office for Niamey, or at our Niamey office for the Bronx. Enter the weight to see the price.
        </p>
      </header>
      <QuoteCalculator rates={business.shippingRates} offices={{ us: business.fullAddress, niger: business.nigerOfficeAddress }} />
    </div>
  );
}
