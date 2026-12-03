import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { formatDollars } from "@/lib/money";
import { Container } from "@/components/site/Container";
import { Icon } from "@/components/site/Icon";
import { PageBanner } from "@/components/site/PageBanner";
import { NOTARY_FEE_DOLLARS, taxGroups } from "@/components/site/service-catalog";
import { DIRECTION_LABEL, DIRECTIONS, rateSummary } from "@/lib/niger-shipping";
import { formatCents } from "@/lib/money";
import { getBusiness } from "@/lib/business-settings";
import { ServiceBlock } from "@/components/site/ServiceBlock";

export const metadata: Metadata = {
  title: "Services",
  description: "Tax preparation, ITIN help, bookkeeping, notary, money transfer, United States–Niger shipping, printing and copies in the Bronx.",
};

const inlineLink = "font-semibold text-navy underline underline-offset-4 hover:text-signal-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal";

function NoticeBox({ children }: { children: ReactNode }) {
  return <div className="space-y-2 rounded-xl border-l-4 border-kraft bg-kraft-light p-4 text-sm text-ink">{children}</div>;
}

export default async function ServicesPage() {
  const business = await getBusiness();
  const { services } = business;
  const groups = taxGroups(business.prices, services);
  return (
    <>
      <PageBanner
        eyebrow="Services"
        title="Everything at one counter"
        description="Taxes, bookkeeping, packages, notary, money transfer and printing, with help in English, Español and Français."
        trail={[
          { name: "Home", path: "/" },
          { name: "Services", path: "/services" },
        ]}
      />

      {groups.length > 0 && (
      <ServiceBlock id="tax" icon="file" title="Tax preparation and bookkeeping">
        <div className="grid gap-5 sm:grid-cols-2">
          {groups.map((group) => (
            <div key={group.id} id={group.id} className="rounded-xl border border-line bg-white p-5">
              <h3 className="font-display text-lg font-extrabold text-navy">{group.title}</h3>
              <p className="mt-1">{group.summary}</p>
              <ul className="mt-3 space-y-1.5 text-ink">
                {group.lines.map((line) => (
                  <li key={line.label} className="flex items-center gap-2">
                    <Icon name="check" className="size-4 flex-none text-signal-dark" />
                    {line.label}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p>
          See <Link href="/pricing" className={inlineLink}>starting prices</Link> or <Link href="/book" className={inlineLink}>book an appointment</Link>.
        </p>
        <NoticeBox>
          <p>{DISCLAIMERS.tax}</p>
          {services.itin && <p>{DISCLAIMERS.itin}</p>}
          <p>{DISCLAIMERS.immigration}</p>
        </NoticeBox>
      </ServiceBlock>
      )}

      {services.notary && (
      <ServiceBlock id="notary" icon="stamp" title="Notary public" tone="mist">
        <p>Signature notarizations while you are present with a valid, unexpired photo ID. Every signer must be in the room, and you should not sign until the notary asks you to.</p>
        <p>
          New York State sets the maximum fee: {formatDollars(NOTARY_FEE_DOLLARS)} per oath or affirmation, and {formatDollars(NOTARY_FEE_DOLLARS)} per person for an acknowledgment.
        </p>
        <NoticeBox>
          <p>{DISCLAIMERS.notaryEn}</p>
          <p lang="es">{DISCLAIMERS.notaryEs}</p>
        </NoticeBox>
      </ServiceBlock>
      )}

      {services.moneyTransfer && (
      <ServiceBlock id="money-transfer" icon="money" title="Money transfer">
        <p>Send money to family or partners. Bring a valid photo ID and the receiver&rsquo;s full details. You see the fee and exchange rate before you pay.</p>
        <NoticeBox>
          <p>{DISCLAIMERS.money}</p>
        </NoticeBox>
      </ServiceBlock>
      )}

      {services.shipping && (
      <ServiceBlock id="shipping" icon="box" title="Shipping: United States ⇄ Niger" tone="mist">
        <p>
          Drop off a package at our Bronx office for pickup at our Niamey office, or the other way around. Every package gets its own tracking number, and you can follow each step online.
        </p>
        <ul className="space-y-1.5 text-ink">
          {DIRECTIONS.map((d) => {
            const r = rateSummary(d, business.shippingRates);
            return (
              <li key={d} className="flex items-center gap-2">
                <Icon name="check" className="size-4 flex-none text-signal-dark" />
                <span>
                  <span className="font-semibold">{DIRECTION_LABEL[d]}</span>: {formatCents(r.perLbCents)} per lb, minimum {formatCents(r.minimumCents)}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/quote" variant="secondary">
            Price a package
          </ButtonLink>
          <ButtonLink href="/track" variant="secondary">
            Track a package
          </ButtonLink>
        </div>
        <NoticeBox>
          <p>{DISCLAIMERS.shipping}</p>
          <p>{DISCLAIMERS.shippingEstimate}</p>
        </NoticeBox>
      </ServiceBlock>
      )}

      {services.printing && (
      <ServiceBlock id="print-copy-scan" icon="printer" title="Print, copy and scan">
        <p>Print forms and documents, scan to email, and make quick copies of IDs, leases and paperwork, in black and white or color.</p>
        <p>Ask at the counter for current prices.</p>
      </ServiceBlock>
      )}

      <section aria-labelledby="services-cta" className="bg-navy-dark py-12 text-white">
        <Container className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="services-cta" className="font-display text-2xl font-extrabold">Not sure what you need?</h2>
          <ButtonLink href="/contact" size="lg">
            Contact us
          </ButtonLink>
        </Container>
      </section>
    </>
  );
}
