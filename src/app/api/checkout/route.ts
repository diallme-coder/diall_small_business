import { logInput } from "@/lib/activity";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { STRIPE_MIN_CENTS } from "@/lib/billing";
import { jsonError, jsonResponse, readJsonBody } from "@/lib/http";
import { findInvoiceForCustomer, startInvoiceCheckout } from "@/lib/invoice-checkout";
import { siteUrl } from "@/lib/site-url";
import { paymentsEnabled } from "@/lib/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ invoiceId: z.string().min(1) });

export async function POST(req: Request) {
  if (!paymentsEnabled()) return jsonError(503, "Online payment isn't available yet. Please pay at the office.");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");
  if (!user.customerId) return jsonError(403, "This login is not linked to a customer record.");

  const body = bodySchema.safeParse(await readJsonBody(req));
  if (!body.success) return jsonError(400, "Invalid request.");

  const invoice = await findInvoiceForCustomer(body.data.invoiceId, user.customerId);
  if (!invoice) return jsonError(404, "Invoice not found.");
  if (invoice.status !== "OPEN") return jsonError(409, "This invoice is not open for payment.");
  if (invoice.totalCents < STRIPE_MIN_CENTS) return jsonError(409, "Please pay this invoice at the office.");

  const baseUrl = siteUrl();
  const started = await startInvoiceCheckout(invoice, {
    customerEmail: user.email,
    successUrl: `${baseUrl}/dashboard/invoices?paid={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${baseUrl}/dashboard/invoices`,
  });
  if (!started.ok) return jsonError(started.status, started.error);

  await logInput(user, "billing", "invoice.checkout_started", `Started paying invoice ${invoice.number} online`, { type: "invoice", id: invoice.id });
  return jsonResponse({ url: started.url });
}
