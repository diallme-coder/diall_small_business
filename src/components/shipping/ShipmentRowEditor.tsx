"use client";

import { useId, type FormEvent } from "react";
import type { ShipmentStatus } from "@prisma/client";
import { updateShipment } from "@/app/actions/shipments";
import { Button, Input, Select } from "@/components/ui";
import { ActionNotice, objectFromForm, useActionRunner } from "@/components/forms/action-runner";
import { SHIPMENT_STATUS } from "@/lib/status-display";

export function ShipmentRowEditor({ id, status, hasTracking }: { id: string; status: ShipmentStatus; hasTracking: boolean }) {
  const fieldId = useId();
  const { pending, result, run } = useActionRunner(updateShipment);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run({ id, ...objectFromForm(event.currentTarget) });
  }

  return (
    <form onSubmit={onSubmit} className="flex min-w-64 flex-col gap-2">
      <label htmlFor={`${fieldId}-status`} className="sr-only">
        Status
      </label>
      <Select id={`${fieldId}-status`} name="status" defaultValue={status}>
        {Object.entries(SHIPMENT_STATUS).map(([value, { label }]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
      {!hasTracking && (
        <>
          <label htmlFor={`${fieldId}-tracking`} className="sr-only">
            Add tracking number
          </label>
          <Input id={`${fieldId}-tracking`} name="trackingNumber" placeholder="Add tracking number" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        </>
      )}
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
      <ActionNotice result={result} />
    </form>
  );
}
