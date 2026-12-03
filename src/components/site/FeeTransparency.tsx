import Link from "next/link";
import { Card } from "@/components/ui";
import { DISCLAIMERS } from "@/lib/disclaimers";

// What a customer is charged and how they pay, for the page right after the refund estimate. Prices
// themselves live on the pricing page and in the saved business settings, so this adds no figures.

const inlineLink =
  "font-semibold text-navy underline underline-offset-4 hover:text-signal-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal";

function Heading({ children }: { children: string }) {
  return <h3 className="font-display text-lg font-extrabold text-navy">{children}</h3>;
}

/** How a "starting at" price becomes the final charge, and where the invoice and receipt live. */
export function FeeTransparency() {
  return (
    <section aria-labelledby="fee-transparency-heading" className="space-y-6">
      <div>
        <h2 id="fee-transparency-heading" className="font-display text-2xl font-extrabold text-navy">
          What it costs and how you pay
        </h2>
        <p className="mt-2 max-w-2xl text-ink-muted">This is how a &ldquo;starting at&rdquo; price becomes your final charge.</p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <Heading>The quoted price is the price</Heading>
          <ul className="mt-3 space-y-2 text-ink">
            <li>
              Every service has a starting price on the{" "}
              <Link href="/pricing" className={inlineLink}>
                pricing page
              </Link>
              .
            </li>
            <li>We tell you the final price before any work begins, and you decide whether to go ahead.</li>
            <li>
              What can move a starting price: the number of forms and schedules, how many states you file in, and how
              complete your records are.
            </li>
            <li>The invoice is the full charge for the work described on it, line by line.</li>
          </ul>
        </Card>

        <Card>
          <Heading>Invoice first, then receipt</Heading>
          <ul className="mt-3 space-y-2 text-ink">
            <li>We give you an invoice that lists each service and what it costs.</li>
            <li>
              Signed-in clients see every invoice in the{" "}
              <Link href="/dashboard/invoices" className={inlineLink}>
                dashboard
              </Link>{" "}
              and can pay it online by card there. After payment, a PDF receipt is ready to download or print in the same
              place.
            </li>
            <li>Prefer to settle up in person? Ask us before the work is done so the invoice matches what you pay.</li>
            <li>{DISCLAIMERS.billOfRights}</li>
          </ul>
        </Card>
      </div>

      <p className="rounded-xl border-l-4 border-kraft bg-kraft-light p-4 text-sm text-ink">{DISCLAIMERS.pricing}</p>
    </section>
  );
}
