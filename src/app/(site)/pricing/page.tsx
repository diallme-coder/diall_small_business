import type { Metadata } from "next";
import { ButtonLink, TableWrap } from "@/components/ui";
import { getBusiness } from "@/lib/business-settings";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { formatDollars } from "@/lib/money";
import { Container } from "@/components/site/Container";
import { PageBanner } from "@/components/site/PageBanner";
import { priceLabel, SampleMark } from "@/components/site/PriceTag";
import { NOTARY_FEE_DOLLARS, taxGroups } from "@/components/site/service-catalog";

export const metadata: Metadata = { title: "Pricing" };

const OTHER_SERVICES: ReadonlyArray<{ service: string; price: string }> = [
  { service: "Shipping (FedEx, UPS, USPS, DHL)", price: "Instant estimate online; final price confirmed at the counter" },
  { service: "Notary public", price: `Up to ${formatDollars(NOTARY_FEE_DOLLARS)} per signer or oath, the maximum set by New York State law` },
  { service: "Money transfer", price: "Fees and exchange rates shown before you pay" },
  { service: "Printing, copies and scanning", price: "Ask at the counter" },
];

function PriceTable({ caption, rows, isSample }: { caption: string; rows: ReadonlyArray<{ label: string; amount: number }>; isSample: boolean }) {
  return (
    <TableWrap>
      <table className="w-full text-left">
        <caption className="border-b border-line bg-navy-50 px-4 py-3 text-left font-display text-lg font-extrabold text-navy">{caption}</caption>
        <thead className="text-sm text-ink-muted">
          <tr>
            <th scope="col" className="px-4 py-2 font-semibold">Service</th>
            <th scope="col" className="px-4 py-2 text-right font-semibold">Starting at</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="px-4 py-3 font-medium text-ink">{row.label}</th>
              <td className="px-4 py-3 text-right">
                <span className="font-display text-lg font-extrabold text-navy">{priceLabel(row.amount)}</span>
                {isSample && (
                  <span className="ml-2 inline-block">
                    <SampleMark />
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

export default async function PricingPage() {
  const { prices, isSample } = await getBusiness();
  return (
    <>
      <PageBanner eyebrow="Pricing" title="Clear prices, no surprises" description="Starting prices for our most requested services. We confirm your final price before we begin." />
      <Container className="space-y-10 py-14 sm:py-20">
        <div className="grid gap-6 lg:grid-cols-2">
          {taxGroups(prices).map((group) => (
            <PriceTable key={group.id} caption={group.title} rows={group.lines} isSample={isSample} />
          ))}
        </div>

        <section aria-labelledby="other-pricing">
          <h2 id="other-pricing" className="mb-4 font-display text-2xl font-extrabold text-navy">Shipping, notary and other services</h2>
          <TableWrap>
            <table className="w-full text-left">
              <caption className="sr-only">How other services are priced</caption>
              <thead className="bg-navy-50 text-sm text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-2 font-semibold">Service</th>
                  <th scope="col" className="px-4 py-2 font-semibold">How it is priced</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {OTHER_SERVICES.map((row) => (
                  <tr key={row.service}>
                    <th scope="row" className="px-4 py-3 font-medium text-ink">{row.service}</th>
                    <td className="px-4 py-3 text-ink-muted">{row.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </section>

        <div className="space-y-2 text-sm text-ink-muted">
          <p>{DISCLAIMERS.pricing}</p>
          <p>{DISCLAIMERS.tax}</p>
          {isSample && <p>{DISCLAIMERS.sample}</p>}
        </div>

        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/book" size="lg">
            File Taxes
          </ButtonLink>
          <ButtonLink href="/quote" variant="secondary" size="lg">
            Get a shipping quote
          </ButtonLink>
        </div>
      </Container>
    </>
  );
}
