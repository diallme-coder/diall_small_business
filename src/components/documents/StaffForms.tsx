"use client";

import type { FormEvent } from "react";
import type { ReturnStatus } from "@prisma/client";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ActionNotice, fieldError, objectFromForm, useActionRunner } from "@/components/forms/action-runner";
import { businessYear } from "@/lib/business-time";
import { RETURN_STATUS, RETURN_TYPE } from "@/lib/status-display";
import { createTaxReturnAction, reviewDocumentAction, updateTaxReturnStatusAction } from "@/app/actions/tax-returns";
import { MIN_TAX_YEAR, maxTaxYear } from "./tax-years";

// These forms submit through onSubmit instead of a form `action`: React resets an action's form
// afterwards, which would wipe what staff typed when the server returns an error.

export function ReviewDocumentForm({ documentId }: { documentId: string }) {
  const { pending, result, run } = useActionRunner(reviewDocumentAction);
  const noteError = fieldError(result, "note");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const decision = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ?? "";
    run({ ...objectFromForm(form), decision }, () => form.reset());
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <input type="hidden" name="documentId" value={documentId} />
      <Field id={`note-${documentId}`} label="Note to client (required when rejecting)" error={noteError}>
        <Textarea id={`note-${documentId}`} name="note" rows={2} maxLength={500} aria-invalid={noteError ? true : undefined} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" value="REVIEWED" disabled={pending}>Mark reviewed</Button>
        <Button type="submit" size="sm" variant="secondary" value="REJECTED" disabled={pending}>Reject</Button>
      </div>
      <ActionNotice result={result} />
    </form>
  );
}

export function CreateTaxReturnForm({ customerId }: { customerId: string }) {
  const { pending, result, run } = useActionRunner(createTaxReturnAction);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(objectFromForm(event.currentTarget));
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="customerId" value={customerId} />
      <Field id="return-year" label="Tax year" required error={fieldError(result, "taxYear")}>
        <Input id="return-year" name="taxYear" type="number" inputMode="numeric" min={MIN_TAX_YEAR} max={maxTaxYear()} defaultValue={businessYear() - 1} required />
      </Field>
      <Field id="return-type" label="Return type" required error={fieldError(result, "returnType")}>
        <Select id="return-type" name="returnType" defaultValue="INDIVIDUAL">
          {Object.entries(RETURN_TYPE).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </Field>
      <div className="flex items-end"><Button type="submit" disabled={pending}>Add return</Button></div>
      <div className="sm:col-span-3"><ActionNotice result={result} /></div>
    </form>
  );
}

export function TaxReturnStatusForm({ taxReturnId, status, staffNote }: { taxReturnId: string; status: ReturnStatus; staffNote: string | null }) {
  const { pending, result, run } = useActionRunner(updateTaxReturnStatusAction);
  const id = `status-${taxReturnId}`;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(objectFromForm(event.currentTarget));
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
      <input type="hidden" name="taxReturnId" value={taxReturnId} />
      <Field id={id} label="Status">
        <Select id={id} name="status" defaultValue={status}>
          {Object.entries(RETURN_STATUS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </Field>
      <Field id={`${id}-note`} label="Internal note" error={fieldError(result, "staffNote")}>
        <Input id={`${id}-note`} name="staffNote" maxLength={1000} defaultValue={staffNote ?? ""} />
      </Field>
      <Button type="submit" variant="secondary" disabled={pending}>Update</Button>
      <div className="sm:col-span-3"><ActionNotice result={result} /></div>
    </form>
  );
}
