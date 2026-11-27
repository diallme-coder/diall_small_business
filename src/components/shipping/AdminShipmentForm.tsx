"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import { createShipment } from "@/app/actions/shipments";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { CARRIERS } from "@/lib/carriers";
import { COUNTRIES } from "@/lib/shipping-estimate";
import { ActionNotice, fieldError, objectFromForm, useActionRunner } from "@/components/forms/action-runner";

export type CustomerOption = { id: string; label: string };

export function AdminShipmentForm({ customers }: { customers: CustomerOption[] }) {
  const id = useId();
  const { pending, result, run } = useActionRunner(createShipment);
  const [search, setSearch] = useState("");

  const visibleCustomers = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return needle ? customers.filter((c) => c.label.toLowerCase().includes(needle)) : customers;
  }, [customers, search]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    run(objectFromForm(form), () => {
      form.reset();
      setSearch("");
    });
  }

  return (
    <Card>
      <h2 className="text-xl font-bold text-ink">Create shipment</h2>
      <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${id}-search`} label="Find customer (optional)">
            <Input id={`${id}-search`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Type a name or email" autoComplete="off" />
          </Field>
          <Field id={`${id}-customer`} label="Customer" hint="Leave blank for a walk-in." error={fieldError(result, "customerId")}>
            <Select id={`${id}-customer`} name="customerId" defaultValue="">
              <option value="">Walk-in (no customer record)</option>
              {visibleCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id={`${id}-carrier`} label="Carrier" required error={fieldError(result, "carrier")}>
            <Select id={`${id}-carrier`} name="carrier" defaultValue="FEDEX">
              {CARRIERS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id={`${id}-service`} label="Service level" required error={fieldError(result, "serviceLevel")}>
            <Input id={`${id}-service`} name="serviceLevel" placeholder="Ground, 2-Day, International Economy…" maxLength={60} required />
          </Field>
          <Field id={`${id}-tracking`} label="Tracking number (optional)" error={fieldError(result, "trackingNumber")}>
            <Input id={`${id}-tracking`} name="trackingNumber" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </Field>
          <Field id={`${id}-recipient`} label="Recipient name" required error={fieldError(result, "recipientName")}>
            <Input id={`${id}-recipient`} name="recipientName" maxLength={100} required />
          </Field>
          <Field id={`${id}-city`} label="Destination city" required error={fieldError(result, "destCity")}>
            <Input id={`${id}-city`} name="destCity" maxLength={80} required />
          </Field>
          <Field id={`${id}-region`} label="State / region" error={fieldError(result, "destRegion")}>
            <Input id={`${id}-region`} name="destRegion" maxLength={60} />
          </Field>
          <Field id={`${id}-postal`} label="Postal code" error={fieldError(result, "destPostalCode")}>
            <Input id={`${id}-postal`} name="destPostalCode" maxLength={20} />
          </Field>
          <Field id={`${id}-country`} label="Country" required error={fieldError(result, "destCountry")}>
            <Select id={`${id}-country`} name="destCountry" defaultValue="US">
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id={`${id}-weight`} label="Weight (lb)" required error={fieldError(result, "weightLb")}>
            <Input id={`${id}-weight`} name="weightLb" inputMode="decimal" required />
          </Field>
          <Field id={`${id}-fee`} label="Shipping fee ($)" error={fieldError(result, "feeDollars")}>
            <Input id={`${id}-fee`} name="feeDollars" inputMode="decimal" placeholder="0.00" />
          </Field>
        </div>
        <ActionNotice result={result} />
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create shipment"}
        </Button>
      </form>
    </Card>
  );
}
