"use client";

import { useId, type FormEvent } from "react";
import type { QuoteStatus } from "@prisma/client";
import { respondToQuote } from "@/app/actions/quotes";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { CARRIERS } from "@/lib/carriers";
import { ActionNotice, fieldError, objectFromForm, useActionRunner } from "@/components/forms/action-runner";
import { QUOTE_STATUS } from "@/lib/status-display";

type Props = { id: string; status: QuoteStatus; quotedDollars: string; quotedCarrier: string; staffNote: string };

export function QuoteResponseForm({ id, status, quotedDollars, quotedCarrier, staffNote }: Props) {
  const fieldId = useId();
  const { pending, result, run } = useActionRunner(respondToQuote);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run({ id, ...objectFromForm(event.currentTarget) });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id={`${fieldId}-price`} label="Quoted price ($)" error={fieldError(result, "quotedDollars")}>
          <Input id={`${fieldId}-price`} name="quotedDollars" inputMode="decimal" defaultValue={quotedDollars} />
        </Field>
        <Field id={`${fieldId}-carrier`} label="Quoted carrier">
          <Select id={`${fieldId}-carrier`} name="quotedCarrier" defaultValue={quotedCarrier}>
            <option value="">Not set</option>
            {CARRIERS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field id={`${fieldId}-status`} label="Status">
          <Select id={`${fieldId}-status`} name="status" defaultValue={status}>
            {Object.entries(QUOTE_STATUS).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field id={`${fieldId}-note`} label="Note to file" error={fieldError(result, "staffNote")}>
        <Textarea id={`${fieldId}-note`} name="staffNote" rows={2} maxLength={1000} defaultValue={staffNote} />
      </Field>
      <ActionNotice result={result} />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving…" : "Save response"}
      </Button>
    </form>
  );
}
