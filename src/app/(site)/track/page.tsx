import type { Metadata } from "next";
import { TrackingForm } from "@/components/shipping/TrackingForm";
import { Card, Notice } from "@/components/ui";
import { CARRIERS } from "@/lib/carriers";
import { DISCLAIMERS } from "@/lib/disclaimers";

export const metadata: Metadata = {
  title: "Track a Package",
  description: "Enter a FedEx, UPS, USPS or DHL tracking number and open the carrier's own tracking page.",
};

export default function TrackPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Track a Package</h1>
        <p className="text-ink-muted">
          Enter your tracking number. We work out the carrier and open that carrier&apos;s own tracking page in a new tab, where you see the latest status.
        </p>
      </header>

      <Card>
        <TrackingForm />
      </Card>

      <section aria-labelledby="carriers-heading" className="space-y-2">
        <h2 id="carriers-heading" className="text-xl font-bold text-ink">
          Supported carriers
        </h2>
        <ul className="list-inside list-disc text-ink">
          {CARRIERS.map((carrier) => (
            <li key={carrier.id}>{carrier.name}</li>
          ))}
        </ul>
        <p className="text-ink-muted">If we guess the wrong carrier, choose the right one from the list before you press Track Package.</p>
      </section>

      <Notice tone="neutral">{DISCLAIMERS.carrier}</Notice>
    </div>
  );
}
