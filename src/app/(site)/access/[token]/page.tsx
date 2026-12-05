import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { resolveGuestLink } from "@/lib/guest-links";
import { formatBusinessDate, formatBusinessDateTime } from "@/lib/business-time";
import { formatCents } from "@/lib/money";
import { INVOICE_STATUS } from "@/lib/status-display";
import { STRIPE_MIN_CENTS } from "@/lib/billing";
import { paymentsEnabled } from "@/lib/stripe";
import { Badge, ButtonLink, Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { GuestPayButton } from "@/components/guest-links/GuestPayButton";
import { UploadPortal } from "@/components/documents/UploadPortal";

export const metadata: Metadata = {
  title: "Pay and upload documents",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type RawSearchParams = Record<string, string | string[] | undefined>;

const firstValue = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

export default async function GuestAccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { token } = await params;
  const link = await resolveGuestLink(token);
  if (!link) notFound();

  const raw = await searchParams;
  const highlightedInvoiceId = firstValue(raw.invoice)?.slice(0, 40) ?? null;
  const paidSession = firstValue(raw.paid)?.slice(0, 200) ?? null;

  const [openInvoices, recentInvoices, returnedInvoice] = await Promise.all([
    // Every open invoice stays reachable, however old it is; the recent paid, disputed and refunded ones are
    // context only, so they are capped.
    db.invoice.findMany({
      where: { customerId: link.customerId, status: "OPEN" },
      orderBy: { createdAt: "asc" },
      include: { items: { orderBy: { id: "asc" } } },
    }),
    db.invoice.findMany({
      where: { customerId: link.customerId, status: { in: ["PAID", "DISPUTED", "REFUNDED"] } },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { items: { orderBy: { id: "asc" } } },
    }),
    paidSession
      ? db.invoice.findFirst({
          where: { stripeCheckoutSessionId: paidSession, customerId: link.customerId },
          select: { number: true, status: true },
        })
      : Promise.resolve(null),
  ]);

  const paymentsReady = paymentsEnabled();
  const invoices = [...openInvoices, ...recentInvoices];
  const ordered = highlightedInvoiceId
    ? [...invoices].sort((a, b) => (a.id === highlightedInvoiceId ? -1 : b.id === highlightedInvoiceId ? 1 : 0))
    : invoices;
  const returnedInvoiceSettled = returnedInvoice !== null && returnedInvoice.status !== "OPEN";
  const customerName = `${link.customer.firstName} ${link.customer.lastName}`.trim();

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
      <PageHeader
        title="Pay your invoice and upload documents"
        description={`Prepared for ${customerName}. This private link works without an account.`}
      />

      <Notice tone="info">
        This link expires {formatBusinessDateTime(link.expiresAt)}. Please do not forward it; anyone with the link can
        use it until then.
      </Notice>

      {paidSession && (
        <Notice tone={returnedInvoiceSettled ? "success" : "info"}>
          {!returnedInvoice
            ? "We could not match that payment to this link. If money left your account, please call the office before paying again."
            : returnedInvoiceSettled
              ? `Payment recorded for invoice ${returnedInvoice.number}. A receipt is being sent to the email on file.`
              : `Payment for invoice ${returnedInvoice.number} is being confirmed. Refresh this page in a moment to see it recorded; a receipt is sent to the email on file once it is.`}
        </Notice>
      )}

      <section aria-labelledby="invoices-heading" className="space-y-3">
        <h2 id="invoices-heading" className="text-xl font-bold text-ink">Invoices</h2>
        {ordered.length === 0 ? (
          <EmptyState title="No invoices yet">There is nothing to pay right now. You can still upload tax documents below.</EmptyState>
        ) : (
          ordered.map((invoice) => {
            const status = INVOICE_STATUS[invoice.status];
            const highlighted = invoice.id === highlightedInvoiceId;
            const canPay = invoice.status === "OPEN" && invoice.totalCents >= STRIPE_MIN_CENTS && paymentsReady;
            const belowMinimum = invoice.status === "OPEN" && invoice.totalCents < STRIPE_MIN_CENTS;
            return (
              <Card key={invoice.id} className={highlighted ? "border-signal ring-2 ring-signal/30" : ""}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-ink">Invoice {invoice.number}</h3>
                    <p className="text-sm text-ink-muted">Dated {formatBusinessDate(invoice.createdAt)}</p>
                  </div>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </div>

                <ul className="mt-4 divide-y divide-line text-sm">
                  {invoice.items.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-4 py-2">
                      <span className="text-ink">
                        {item.description}
                        {item.quantity > 1 ? ` × ${item.quantity}` : ""}
                      </span>
                      <span className="shrink-0 font-medium text-ink">{formatCents(item.quantity * item.unitAmountCents, invoice.currency)}</span>
                    </li>
                  ))}
                  {invoice.taxCents > 0 && (
                    <li className="flex items-start justify-between gap-4 py-2 text-ink-muted">
                      <span>Sales tax</span>
                      <span className="shrink-0 font-medium text-ink">{formatCents(invoice.taxCents, invoice.currency)}</span>
                    </li>
                  )}
                </ul>

                <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                  <p className="text-lg font-bold text-ink">Total {formatCents(invoice.totalCents, invoice.currency)}</p>
                  {canPay && (
                    <GuestPayButton token={token} invoiceId={invoice.id} amountLabel={formatCents(invoice.totalCents, invoice.currency)} />
                  )}
                </div>
                {invoice.status === "OPEN" && !paymentsReady && (
                  <p className="mt-2 text-sm text-ink-muted">Online card payment is unavailable right now. Please pay at the office.</p>
                )}
                {belowMinimum && (
                  <p className="mt-2 text-sm text-ink-muted">This invoice is below the card minimum. Please pay it at the office.</p>
                )}
              </Card>
            );
          })
        )}
      </section>

      <section aria-labelledby="upload-heading" className="space-y-3">
        <h2 id="upload-heading" className="text-xl font-bold text-ink">Upload tax documents</h2>
        <p className="text-ink-muted">
          Send W-2s, 1099s, ID and business documents securely. Files are private and reviewed by our staff.
        </p>
        <UploadPortal token={token} />
      </section>

      <p className="text-sm text-ink-muted">
        Need help or a new link?{" "}
        <ButtonLink href="/contact" variant="ghost" size="sm" className="min-h-0 px-1 py-0 underline">Contact the office</ButtonLink>.
      </p>
    </div>
  );
}
