import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { STRIPE_MIN_CENTS } from "@/lib/billing";
import { jsonError, jsonResponse, readJsonBody } from "@/lib/http";
import { findInvoiceForCustomer, startInvoiceCheckout } from "@/lib/invoice-checkout";
import { resolveGuestLink } from "@/lib/guest-links";
import { recordHitAndCheckLimit } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/site-url";
import { paymentsEnabled } from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  token: z.string().min(1).max(100),
  invoiceId: z.string().min(1).max(40),
});

export async function POST(request: Request) {
  if (!paymentsEnabled()) return jsonError(503, "Online payment isn't available right now. Please pay at the office.");
  if (await recordHitAndCheckLimit("guest-checkout", 15, 10 * 60 * 1000)) {
    return jsonError(429, "Too many payment attempts. Please wait a few minutes and try again.");
  }

  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return jsonError(400, "Invalid request.");
  const { token, invoiceId } = parsed.data;

  const link = await resolveGuestLink(token);
  if (!link) return jsonError(404, "This link is invalid or has expired.");

  const invoice = await findInvoiceForCustomer(invoiceId, link.customerId);
  if (!invoice) return jsonError(404, "Invoice not found.");
  if (invoice.status !== "OPEN") return jsonError(409, "This invoice is not open for payment.");
  if (invoice.totalCents < STRIPE_MIN_CENTS) return jsonError(409, "Please pay this invoice at the office.");

  const pageUrl = `${siteUrl()}/access/${encodeURIComponent(token)}`;
  const started = await startInvoiceCheckout(invoice, {
    customerEmail: link.customer.email,
    successUrl: `${pageUrl}?paid={CHECKOUT_SESSION_ID}`,
    cancelUrl: pageUrl,
  });
  if (!started.ok) return jsonError(started.status, started.error);

  await logActivity({
    actor: { guestEmail: link.customer.email },
    kind: "input",
    area: "billing",
    action: "invoice.checkout_started_guest",
    summary: `Started paying invoice ${invoice.number} through a secure link`,
    target: { type: "invoice", id: invoice.id },
  });
  return jsonResponse({ url: started.url });
}
