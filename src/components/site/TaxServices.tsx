import { ButtonLink, Card } from "@/components/ui";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { TaxRightsNotice } from "./TaxRightsNotice";
import { Icon } from "./Icon";
import { PriceTag } from "./PriceTag";
import { Section } from "./Section";
import { taxGroups, type CatalogGroup } from "./service-catalog";
import { getBusiness } from "@/lib/business-settings";

function ServiceCard({ group }: { group: CatalogGroup }) {
  return (
    <Card className="flex flex-col p-0">
      <div className="flex items-start gap-4 border-b border-line p-5">
        <span className="grid size-12 flex-none place-items-center rounded-xl bg-navy text-white">
          <Icon name={group.icon} className="size-6" />
        </span>
        <div>
          <h3 className="font-display text-xl font-extrabold leading-tight text-navy">{group.title}</h3>
          <p className="mt-1 text-ink-muted">{group.summary}</p>
        </div>
      </div>
      <ul className="divide-y divide-line px-5">
        {group.lines.map((line) => (
          <li key={line.label} className="flex items-center justify-between gap-4 py-3">
            <span className="font-medium text-ink">{line.label}</span>
            <PriceTag amount={line.amount} />
          </li>
        ))}
      </ul>
      <div className="mt-auto space-y-3 p-5 pt-3">
        {group.id === "itin" && <p className="rounded-lg bg-mist p-3 text-sm text-ink-muted">{DISCLAIMERS.itin}</p>}
        <ButtonLink href="/book" variant="secondary" size="md" className="w-full">
          Book this service
        </ButtonLink>
      </div>
    </Card>
  );
}

export async function TaxServices() {
  const { prices, services } = await getBusiness();
  const groups = taxGroups(prices, services);
  if (groups.length === 0) return null;
  return (
    <Section id="tax-services" eyebrow="Tax services" title="Tax help for individuals, families and businesses" intro="Pick the service that fits. You see the final price before we begin.">
      <div className="grid gap-5 md:grid-cols-2">
        {groups.map((group) => (
          <ServiceCard key={group.id} group={group} />
        ))}
      </div>
      <p className="mt-6 max-w-3xl text-sm text-ink-muted">{DISCLAIMERS.pricing}</p>
      <div className="mt-4 max-w-3xl">
        <TaxRightsNotice />
      </div>
    </Section>
  );
}
