import { paymentsEnabled } from "@/lib/stripe";
import { PayButton } from "./PayButton";

/** "Pay now" when online payment is set up; otherwise a plain pay-at-the-office note. */
export function InvoicePayAction({ invoiceId }: { invoiceId: string }) {
  if (paymentsEnabled()) return <PayButton invoiceId={invoiceId} />;
  return <p className="text-sm font-medium text-ink-muted">Pay at the office</p>;
}
