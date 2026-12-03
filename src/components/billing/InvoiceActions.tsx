"use client";

import { useRouter } from "next/navigation";
import { recordInStorePaymentAction, refundInvoiceAction, voidInvoiceAction } from "@/app/actions/billing";
import type { ActionResult } from "@/lib/action-result";
import { ActionNotice, useActionRunner } from "@/components/forms/action-runner";
import { Button } from "@/components/ui";

type PaymentMethod = "STRIPE" | "CASH" | "CARD_IN_STORE";

/**
 * Staff controls for an invoice: take a payment or void it while it is open; refund it, or void a payment
 * recorded by mistake, once it is paid. The server re-checks the staff role and the invoice state.
 */
export function InvoiceActions({
  invoiceId,
  invoiceNumber,
  status,
  paymentMethod,
  amountLabel,
}: {
  invoiceId: string;
  invoiceNumber: string;
  status: "OPEN" | "PAID";
  paymentMethod?: PaymentMethod | null;
  /** The invoice total, so the confirmation says how much goes back. */
  amountLabel?: string;
}) {
  const router = useRouter();
  const { pending, result, run } = useActionRunner((action: () => Promise<ActionResult<unknown>>) => action());

  const start = (action: () => Promise<ActionResult<unknown>>) => run(action, () => router.refresh());
  const online = paymentMethod === "STRIPE";
  const amount = amountLabel ?? "the payment";

  function confirmVoid() {
    const message =
      status === "PAID"
        ? `Void invoice ${invoiceNumber} and reverse its receipt? Do this only when the payment was recorded by mistake; if the customer is getting money back, use Refund.`
        : `Void invoice ${invoiceNumber}? The customer will no longer be able to pay it.`;
    if (window.confirm(message)) start(() => voidInvoiceAction({ invoiceId }));
  }

  function confirmRefund() {
    const message = online
      ? `Refund ${amount} to the card through Stripe? Stripe sends the money back and a refund receipt is issued.`
      : `Record that ${amount} was handed back? The payment receipt is reversed and a refund receipt is issued.`;
    if (window.confirm(message)) start(() => refundInvoiceAction({ invoiceId }));
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {status === "OPEN" ? (
          <>
            <Button type="button" disabled={pending} onClick={() => start(() => recordInStorePaymentAction({ invoiceId, method: "CASH" }))}>
              Record cash payment
            </Button>
            <Button type="button" variant="secondary" disabled={pending} onClick={() => start(() => recordInStorePaymentAction({ invoiceId, method: "CARD_IN_STORE" }))}>
              Record in-store card payment
            </Button>
            <Button type="button" variant="danger" disabled={pending} onClick={confirmVoid}>
              Void invoice
            </Button>
          </>
        ) : (
          <>
            <Button type="button" variant="danger" disabled={pending} onClick={confirmRefund}>
              Refund {amount}
            </Button>
            {!online && (
              <Button type="button" variant="secondary" disabled={pending} onClick={confirmVoid}>
                Void payment instead
              </Button>
            )}
          </>
        )}
      </div>
      <ActionNotice result={result} />
    </div>
  );
}
