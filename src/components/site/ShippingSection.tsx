import { DISCLAIMERS } from "@/lib/disclaimers";
import { QuoteCalculator } from "@/components/shipping/QuoteCalculator";
import { TrackingForm } from "@/components/shipping/TrackingForm";
import { Card } from "@/components/ui";
import { Icon, type IconName } from "./Icon";
import { Section } from "./Section";
import { getBusiness } from "@/lib/business-settings";
import { CARRIER_NAMES } from "./service-catalog";

const FEATURES: ReadonlyArray<{ icon: IconName; title: string; text: string }> = [
  { icon: "calculator", title: "Shipping rate calculator", text: "Get an instant estimate, then ask for an exact quote." },
  { icon: "box", title: "Domestic shipping", text: "Packed and sent from our counter across the U.S." },
  { icon: "globe", title: "International shipping", text: "Send packages abroad. We confirm the final price after weighing." },
  { icon: "search", title: "Package tracking lookup", text: "Enter a number and we link you to the carrier's tracking page." },
  { icon: "tag", title: "Label printing", text: "Drop-off labels online. Carrier postage labels are printed at the counter." },
];

export async function ShippingSection() {
  const { address } = await getBusiness();
  return (
    <Section id="shipping" eyebrow="Shipping" title="Secure package shipping, quoted before you pay" tone="mist">
      <ul aria-label="Carriers we ship with" className="mb-8 flex flex-wrap gap-3">
        {CARRIER_NAMES.map((name) => (
          <li key={name} className="rounded-lg border-2 border-navy bg-white px-5 py-2 font-display text-lg font-extrabold tracking-tight text-navy">
            {name}
          </li>
        ))}
      </ul>

      <ul className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
          <h3 className="mb-4 font-display text-xl font-extrabold text-navy">Estimate your shipping</h3>
          <QuoteCalculator defaultFromZip={address.zip} />
        </Card>
        <Card className="self-start p-5 sm:p-6">
          <h3 className="mb-4 font-display text-xl font-extrabold text-navy">Track a package</h3>
          <TrackingForm />
        </Card>
      </div>
      <p className="mt-6 max-w-3xl text-sm text-ink-muted">{DISCLAIMERS.carrier}</p>
    </Section>
  );
}
