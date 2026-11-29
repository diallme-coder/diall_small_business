import { DISCLAIMERS } from "@/lib/disclaimers";
import { QuoteCalculator } from "@/components/shipping/QuoteCalculator";
import { TrackingForm } from "@/components/shipping/TrackingForm";
import { Card } from "@/components/ui";
import { formatCents } from "@/lib/money";
import { DIRECTION_LABEL, DIRECTIONS, rateSummary } from "@/lib/niger-shipping";
import { Icon, type IconName } from "./Icon";
import { Section } from "./Section";
import { getBusiness } from "@/lib/business-settings";

const FEATURES: ReadonlyArray<{ icon: IconName; title: string; text: string }> = [
  { icon: "globe", title: "Both directions", text: "From the Bronx to Niamey, and from Niamey to the Bronx." },
  { icon: "calculator", title: "Simple pricing", text: "One price per pound, with a minimum per package. No hidden fees." },
  { icon: "search", title: "Track every step", text: "Each package gets its own tracking number and a timeline of updates." },
  { icon: "box", title: "Office to office", text: "Drop off at one of our offices; the recipient picks up at the other." },
];

export async function ShippingSection() {
  const business = await getBusiness();
  return (
    <Section id="shipping" eyebrow="Shipping" title="Send packages between the United States and Niger" tone="mist">
      <ul aria-label="Shipping prices" className="mb-8 flex flex-wrap gap-3">
        {DIRECTIONS.map((d) => {
          const r = rateSummary(d, business.shippingRates);
          return (
            <li key={d} className="rounded-lg border-2 border-navy bg-white px-5 py-2 text-navy">
              <span className="font-display text-lg font-extrabold tracking-tight">{DIRECTION_LABEL[d]}</span>
              <span className="ml-2 text-sm font-semibold">
                {formatCents(r.perLbCents)}/lb · min {formatCents(r.minimumCents)}
              </span>
            </li>
          );
        })}
      </ul>

      <ul className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((feature) => (
          <li key={feature.title} className="rounded-xl border border-line bg-white p-4">
            <span className="grid size-9 place-items-center rounded-lg bg-kraft-light text-kraft-ink">
              <Icon name={feature.icon} />
            </span>
            <h3 className="mt-3 font-bold leading-snug text-ink">{feature.title}</h3>
            <p className="mt-1 text-sm text-ink-muted">{feature.text}</p>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h3 className="mb-4 font-display text-xl font-extrabold text-navy">Price your package</h3>
          <QuoteCalculator rates={business.shippingRates} offices={{ us: business.fullAddress, niger: business.nigerOfficeAddress }} />
        </Card>
        <Card className="self-start p-5 sm:p-6">
          <h3 className="mb-4 font-display text-xl font-extrabold text-navy">Track a package</h3>
          <TrackingForm />
        </Card>
      </div>
      <p className="mt-6 max-w-3xl text-sm text-ink-muted">{DISCLAIMERS.shipping}</p>
    </Section>
  );
}
