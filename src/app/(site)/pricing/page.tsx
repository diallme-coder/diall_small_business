import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, TableWrap } from "@/components/ui";
import { BUSINESS } from "@/lib/business";
import { getBusiness } from "@/lib/business-settings";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { formatCents, formatDollars } from "@/lib/money";
import type { Business } from "@/lib/business-profile";
import { DIRECTION_LABEL, DIRECTIONS, rateSummary } from "@/lib/niger-shipping";
import { Container } from "@/components/site/Container";
import { hoursSummary } from "@/components/site/hours";
import { Icon, type IconName } from "@/components/site/Icon";
import { PageBanner } from "@/components/site/PageBanner";
import { priceLabel, SampleMark } from "@/components/site/PriceTag";
import { NOTARY_FEE_DOLLARS, taxGroups } from "@/components/site/service-catalog";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Starting prices for tax preparation, ITIN help, bookkeeping, notary, money transfer and United States–Niger shipping in the Bronx, NY.",
};

const inlineLink =
  "font-semibold text-navy underline underline-offset-4 hover:text-signal-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal";

const cardLink =
  "group flex min-h-24 items-start gap-3 rounded-xl border border-line bg-white p-4 transition-colors hover:border-navy hover:bg-navy-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal";

type OtherRow = { service: string; price: string; href: string };

function otherServices(business: Business): ReadonlyArray<OtherRow> {
  const { services, shippingRates } = business;
  const rows: Array<OtherRow | false> = [
    services.notary && { service: "Notary public", price: `Up to ${formatDollars(NOTARY_FEE_DOLLARS)} per signer or oath, the maximum set by New York State law`, href: "/services#notary" },
    services.moneyTransfer && { service: "Money transfer", price: "Fees and exchange rates shown before you pay", href: "/services#money-transfer" },
    services.printing && { service: "Printing, copies and scanning", price: "Ask at the counter", href: "/services#print-copy-scan" },
  ];
  const shipping = services.shipping
    ? DIRECTIONS.map((d) => {
        const r = rateSummary(d, shippingRates);
        return { service: `Shipping: ${DIRECTION_LABEL[d]}`, price: `${formatCents(r.perLbCents)} per lb, minimum ${formatCents(r.minimumCents)} per package`, href: "/services#shipping" };
      })
    : [];
  return [...shipping, ...rows.filter((r): r is OtherRow => r !== false)];
}

function PriceTable({ caption, rows, isSample, moreHref }: { caption: string; rows: ReadonlyArray<{ label: string; amount: number }>; isSample: boolean; moreHref?: string }) {
  return (
    <div>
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
      {moreHref && (
        <p className="mt-2 text-sm">
          <Link href={moreHref} className={inlineLink}>
            What is included<span className="sr-only"> in {caption}</span>
          </Link>
        </p>
      )}
    </div>
  );
}

function DecisionPath({ href, icon, title, text }: { href: string; icon: IconName; title: string; text: string }) {
  return (
    <Link href={href} className={cardLink}>
      <span className="grid size-11 flex-none place-items-center rounded-xl bg-navy-50 text-navy group-hover:bg-white">
        <Icon name={icon} />
      </span>
      <span className="min-w-0">
        <span className="block font-display text-lg font-extrabold text-navy">{title}</span>
        <span className="mt-0.5 block text-sm text-ink-muted">{text}</span>
      </span>
    </Link>
  );
}

export default async function PricingPage() {
  const business = await getBusiness();
  const { prices, isSample, services } = business;
  const groups = taxGroups(prices, services);
  const others = otherServices(business);
  const paths: Array<{ href: string; icon: IconName; title: string; text: string }> = [
    ...(groups.length > 0 ? [{ href: "/book", icon: "calendar" as const, title: "Filing taxes", text: "Book an appointment. We confirm your price before we begin." }] : []),
    ...(services.shipping ? [{ href: "/quote", icon: "box" as const, title: "Shipping a package", text: "Price a package to or from Niger, then request an exact quote." }] : []),
    { href: "/contact", icon: "chat" as const, title: "Not sure yet", text: `Call, WhatsApp or send a note. We answer in ${BUSINESS.languages.join(", ")}.` },
  ];
  return (
    <>
      <PageBanner
        eyebrow="Pricing"
        title="Clear prices, no surprises"
        description="Starting prices for our most requested services. We confirm your final price before we begin."
        trail={[
          { name: "Home", path: "/" },
          { name: "Pricing", path: "/pricing" },
        ]}
      />
      <Container className="space-y-10 py-14 sm:py-20">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-navy/15 bg-navy-50 p-5 sm:p-6">
          <div className="max-w-xl">
            <h2 className="font-display text-xl font-extrabold text-navy sm:text-2xl">Ready when you are</h2>
            <p className="mt-1 text-ink-muted">Book a time, ask a question first, or walk in during open hours. Nothing is charged before you agree to the price.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {groups.length > 0 && (
              <ButtonLink href="/book" size="lg">
                Book an appointment
              </ButtonLink>
            )}
            <ButtonLink href="/contact" variant="secondary" size="lg">
              Ask a question
            </ButtonLink>
          </div>
        </div>

        <section aria-labelledby="pricing-paths">
          <h2 id="pricing-paths" className="mb-4 font-display text-2xl font-extrabold text-navy">Which one do you need?</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {paths.map((path) => (
              <DecisionPath key={path.href} href={path.href} icon={path.icon} title={path.title} text={path.text} />
            ))}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          {groups.map((group) => (
            <PriceTable key={group.id} caption={group.title} rows={group.lines} isSample={isSample} moreHref="/services#tax" />
          ))}
        </div>

        {others.length > 0 && (
        <section aria-labelledby="other-pricing">
          <h2 id="other-pricing" className="mb-4 font-display text-2xl font-extrabold text-navy">Shipping and other services</h2>
          <TableWrap>
            <table className="w-full text-left">
              <caption className="sr-only">How other services are priced</caption>
              <thead className="bg-navy-50 text-sm text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-2 font-semibold">Service</th>
                  <th scope="col" className="px-4 py-2 font-semibold">How it is priced</th>
                  <th scope="col" className="px-4 py-2 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {others.map((row) => (
                  <tr key={row.service}>
                    <th scope="row" className="px-4 py-3 font-medium text-ink">{row.service}</th>
                    <td className="px-4 py-3 text-ink-muted">{row.price}</td>
                    <td className="px-4 py-3">
                      <Link href={row.href} className={inlineLink}>
                        Learn more<span className="sr-only"> about {row.service}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </section>
        )}

        <ul className="grid gap-3 rounded-xl bg-mist p-5 text-sm text-ink sm:grid-cols-3">
          <li className="flex items-start gap-2">
            <Icon name="globe" className="mt-0.5 size-5 flex-none text-navy" />
            <span>We speak {BUSINESS.languages.join(", ")}.</span>
          </li>
          <li className="flex items-start gap-2">
            <Icon name="pin" className="mt-0.5 size-5 flex-none text-navy" />
            <span>{business.fullAddress}</span>
          </li>
          <li className="flex items-start gap-2">
            <Icon name="clock" className="mt-0.5 size-5 flex-none text-navy" />
            <span>Walk in: {hoursSummary(business.hours)}.</span>
          </li>
        </ul>

        <div className="space-y-2 text-sm text-ink-muted">
          <p>{DISCLAIMERS.pricing}</p>
          <p>{DISCLAIMERS.tax}</p>
          {isSample && <p>{DISCLAIMERS.sample}</p>}
        </div>

        <div className="flex flex-wrap gap-3">
          {groups.length > 0 && (
            <ButtonLink href="/book" size="lg">
              File Taxes
            </ButtonLink>
          )}
          {services.shipping && (
            <ButtonLink href="/quote" variant="secondary" size="lg">
              Price a package to Niger
            </ButtonLink>
          )}
          <ButtonLink href="/faq" variant="ghost" size="lg">
            Read the FAQ
          </ButtonLink>
        </div>
      </Container>
    </>
  );
}
