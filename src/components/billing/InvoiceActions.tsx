"use client";

import { useRouter } from "next/navigation";
import { recordInStorePaymentAction, voidInvoiceAction } from "@/app/actions/billing";
import type { ActionResult } from "@/lib/action-result";
import { ActionNotice, useActionRunner } from "@/components/forms/action-runner";
import { Button } from "@/components/ui";

/** Staff controls for an OPEN invoice. The server re-checks staff role and invoice state. */
export function InvoiceActions({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();
  const { pending, result, run } = useActionRunner((action: () => Promise<ActionResult<unknown>>) => action());

  const start = (action: () => Promise<ActionResult<unknown>>) => run(action, () => router.refresh());

  function confirmVoid() {
    if (window.confirm("Void this invoice? The customer will no longer be able to pay it.")) {
      start(() => voidInvoiceAction({ invoiceId }));
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={pending} onClick={() => start(() => recordInStorePaymentAction({ invoiceId, method: "CASH" }))}>
          Record cash payment
        </Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={() => start(() => recordInStorePaymentAction({ invoiceId, method: "CARD_IN_STORE" }))}>
          Record in-store card payment
        </Button>
        <Button type="button" variant="danger" disabled={pending} onClick={confirmVoid}>
          Void invoice
        </Button>
      </div>
      <ActionNotice result={result} />
    </div>
  );
}
