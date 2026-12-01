"use client";

import Link from "next/link";
import { useId, useMemo, useState, type FormEvent } from "react";
import type { ShipmentDirection } from "@prisma/client";
import { createShipment } from "@/app/actions/shipments";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { ActionNotice, fieldError, objectFromForm, useActionRunner } from "@/components/forms/action-runner";
import type { ShippingRates } from "@/lib/business-profile";
import { formatCents } from "@/lib/money";
import { DIRECTION_LABEL, DIRECTIONS, MAX_WEIGHT_LB, shippingPriceCents } from "@/lib/niger-shipping";

export type CustomerOption = { id: string; label: string };

type Props = {
  customers: CustomerOption[];
  rates: ShippingRates;
  /** Destination city suggested for each direction. */
  defaultCities: Record<ShipmentDirection, string>;
  /** The Business settings master switch for shipping emails. */
  emailsEnabled: boolean;
};

export function AdminShipmentForm({ customers, rates, defaultCities, emailsEnabled }: Props) {
  const id = useId();
  const { pending, result, run } = useActionRunner(createShipment);
  const [search, setSearch] = useState("");
  const [direction, setDirection] = useState<ShipmentDirection>("US_TO_NIGER");
  const [destCity, setDestCity] = useState(defaultCities.US_TO_NIGER);
  const [weightLb, setWeightLb] = useState("");
  const [emailCustomer, setEmailCustomer] = useState(emailsEnabled);

  const visibleCustomers = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return needle ? customers.filter((c) => c.label.toLowerCase().includes(needle)) : customers;
  }, [customers, search]);

  const price = weightLb ? shippingPriceCents(direction, Number(weightLb), rates) : null;

  function changeDirection(next: ShipmentDirection) {
    // Keep a city staff typed themselves; swap only the suggested one.
    if (destCity === defaultCities[direction]) setDestCity(defaultCities[next]);
    setDirection(next);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    run({ ...objectFromForm(form), direction, destCity, weightLb, emailCustomer: emailsEnabled && emailCustomer }, () => {
      form.reset();
      setSearch("");
      setWeightLb("");
      setDestCity(defaultCities[direction]);
    });
  }

  const created = result?.ok ? (result.data as { id: string; trackingNumber: string } | undefined) : undefined;

  return (
    <Card>
      <h2 className="text-xl font-bold text-ink">New shipment</h2>
      <p className="mt-1 text-sm text-ink-muted">A tracking number is issued automatically, and the first update (Received at our office) is added for you.</p>
      <form onSubmit={onSubmit} noValidate className="mt-4 space-y-6">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink">Direction *</legend>
          <div className="flex flex-wrap gap-3">
            {DIRECTIONS.map((d) => (
              <label key={d} className={`flex cursor-pointer items-center gap-2 rounded-lg border-2 px-4 py-2 ${d === direction ? "border-navy bg-navy/5" : "border-slate-200"}`}>
                <input type="radio" name={`${id}-direction`} checked={d === direction} onChange={() => changeDirection(d)} className="h-4 w-4 accent-navy" />
                <span className="font-semibold text-ink">{DIRECTION_LABEL[d]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${id}-search`} label="Find customer (optional)">
            <Input id={`${id}-search`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Type a name or email" autoComplete="off" />
          </Field>
          <Field id={`${id}-customer`} label="Customer" hint="Linking a customer shows the package in their account." error={fieldError(result, "customerId")}>
            <Select id={`${id}-customer`} name="customerId" defaultValue="">
              <option value="">Walk-in (no customer record)</option>
              {visibleCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <fieldset className="grid gap-4 sm:grid-cols-3">
          <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-ink-muted">Sender</legend>
          <Field id={`${id}-sname`} label="Name" required error={fieldError(result, "senderName")}>
            <Input id={`${id}-sname`} name="senderName" maxLength={100} required />
          </Field>
          <Field id={`${id}-sphone`} label="Phone" required error={fieldError(result, "senderPhone")}>
            <Input id={`${id}-sphone`} name="senderPhone" type="tel" maxLength={30} required />
          </Field>
          <Field id={`${id}-semail`} label="Email" hint="Status emails go here." error={fieldError(result, "senderEmail")}>
            <Input id={`${id}-semail`} name="senderEmail" type="email" maxLength={200} />
          </Field>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-3">
          <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-ink-muted">Recipient</legend>
          <Field id={`${id}-rname`} label="Name" required error={fieldError(result, "recipientName")}>
            <Input id={`${id}-rname`} name="recipientName" maxLength={100} required />
          </Field>
          <Field id={`${id}-rphone`} label="Phone" required error={fieldError(result, "recipientPhone")}>
            <Input id={`${id}-rphone`} name="recipientPhone" type="tel" maxLength={30} required />
          </Field>
          <Field id={`${id}-city`} label="Destination city" required error={fieldError(result, "destCity")}>
            <Input id={`${id}-city`} value={destCity} onChange={(e) => setDestCity(e.target.value)} maxLength={80} required />
          </Field>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field id={`${id}-weight`} label="Weight (lb)" required error={fieldError(result, "weightLb")} hint={`Up to ${MAX_WEIGHT_LB} lb.`}>
            <Input id={`${id}-weight`} value={weightLb} onChange={(e) => setWeightLb(e.target.value)} inputMode="decimal" required />
          </Field>
          <Field
            id={`${id}-fee`}
            label="Price ($)"
            hint={price !== null ? `Leave blank to charge ${formatCents(price)} from your rates.` : "Leave blank to use your rates."}
            error={fieldError(result, "feeDollars")}
          >
            <Input id={`${id}-fee`} name="feeDollars" inputMode="decimal" placeholder={price !== null ? (price / 100).toFixed(2) : ""} />
          </Field>
          <Field id={`${id}-contents`} label="Contents (optional)" error={fieldError(result, "contents")}>
            <Textarea id={`${id}-contents`} name="contents" rows={1} maxLength={300} />
          </Field>
        </div>

        <label className={`flex items-start gap-2 text-sm ${emailsEnabled ? "text-ink" : "text-ink-muted"}`}>
          <input type="checkbox" checked={emailsEnabled && emailCustomer} disabled={!emailsEnabled} onChange={(e) => setEmailCustomer(e.target.checked)} className="mt-0.5 h-4 w-4 accent-navy" />
          <span>
            Email the sender their tracking number
            {!emailsEnabled && <span className="block">Shipping emails are turned off in Business settings.</span>}
          </span>
        </label>

        <ActionNotice result={result} />
        {created && (
          <p className="text-sm">
            <Link href={`/admin/shipping/${created.id}`} className="font-semibold text-navy underline">
              Open {created.trackingNumber}
            </Link>{" "}
            ·{" "}
            <a href={`/api/labels/${created.id}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">
              Print label
            </a>
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create shipment"}
        </Button>
      </form>
    </Card>
  );
}
