"use client";

import { useId, useState, type FormEvent } from "react";
import type { ShipmentStatus } from "@prisma/client";
import { addShipmentUpdate } from "@/app/actions/shipments";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { ActionNotice, fieldError, useActionRunner } from "@/components/forms/action-runner";
import { NORMAL_STEPS, SHIPMENT_STATUSES } from "@/lib/niger-shipping";
import { SHIPMENT_STATUS } from "@/lib/status-display";

type Props = {
  shipmentId: string;
  currentStatus: ShipmentStatus;
  /** Suggested location for each status, worked out on the server from the offices in Business settings. */
  locations: Record<ShipmentStatus, string>;
  /** Business settings master switch. */
  emailsEnabled: boolean;
  /** Whether the shipment has any address to email. */
  hasEmail: boolean;
};

function nextStatus(current: ShipmentStatus): ShipmentStatus {
  const i = NORMAL_STEPS.indexOf(current);
  return i >= 0 && i < NORMAL_STEPS.length - 1 ? NORMAL_STEPS[i + 1]! : current;
}

export function ShipmentUpdateForm({ shipmentId, currentStatus, locations, emailsEnabled, hasEmail }: Props) {
  const id = useId();
  const initial = nextStatus(currentStatus);
  const [status, setStatus] = useState<ShipmentStatus>(initial);
  const [location, setLocation] = useState(locations[initial]);
  const [note, setNote] = useState("");
  const canEmail = emailsEnabled && hasEmail;
  const [emailCustomer, setEmailCustomer] = useState(canEmail);
  const { pending, result, run } = useActionRunner(addShipmentUpdate);

  function changeStatus(next: ShipmentStatus) {
    // Replace the location only if staff haven't typed their own.
    if (location === locations[status]) setLocation(locations[next]);
    setStatus(next);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run({ shipmentId, status, location, note, emailCustomer: canEmail && emailCustomer }, () => {
      const after = nextStatus(status);
      setStatus(after);
      setLocation(locations[after]);
      setNote("");
    });
  }

  const emailHelp = !emailsEnabled ? "Shipping emails are turned off in Business settings." : !hasEmail ? "This shipment has no email address." : null;

  return (
    <Card>
      <h2 className="text-lg font-bold text-ink">Add an update</h2>
      <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${id}-status`} label="New status" required error={fieldError(result, "status")}>
            <Select id={`${id}-status`} value={status} onChange={(e) => changeStatus(e.target.value as ShipmentStatus)}>
              {SHIPMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {SHIPMENT_STATUS[s].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id={`${id}-location`} label="Where is the package?" required error={fieldError(result, "location")}>
            <Input id={`${id}-location`} value={location} onChange={(e) => setLocation(e.target.value)} maxLength={100} required />
          </Field>
        </div>
        <Field id={`${id}-note`} label="Note for the customer (optional)" hint="Shown on the tracking page and in the email." error={fieldError(result, "note")}>
          <Textarea id={`${id}-note`} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} />
        </Field>
        <label className={`flex items-start gap-2 text-sm ${canEmail ? "text-ink" : "text-ink-muted"}`}>
          <input type="checkbox" checked={canEmail && emailCustomer} disabled={!canEmail} onChange={(e) => setEmailCustomer(e.target.checked)} className="mt-0.5 h-4 w-4 accent-navy" />
          <span>
            Email the customer about this update
            {emailHelp && <span className="block">{emailHelp}</span>}
          </span>
        </label>
        <ActionNotice result={result} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save update"}
        </Button>
      </form>
    </Card>
  );
}
