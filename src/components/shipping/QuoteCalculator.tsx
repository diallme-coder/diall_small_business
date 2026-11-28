"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import { requestQuote } from "@/app/actions/quotes";
import { Button, Card, Field, Input, Notice, Select } from "@/components/ui";
import { Honeypot } from "@/components/forms/Honeypot";
import { ActionNotice, fieldError, objectFromForm, useActionRunner } from "@/components/forms/action-runner";
import { carrierName, CARRIERS } from "@/lib/carriers";
import { DISCLAIMERS } from "@/lib/disclaimers";
import { formatCents } from "@/lib/money";
import { BUSINESS } from "@/lib/business";
import { COUNTRIES, estimateShipping, formatDays, type CarrierPreference } from "@/lib/shipping-estimate";

const PACKAGE_FIELDS = ["fromZip", "destCountry", "destPostalCode", "weightLb", "lengthIn", "widthIn", "heightIn"];

const SORTED_COUNTRIES = [...COUNTRIES.slice(0, 1), ...COUNTRIES.slice(1).sort((a, b) => a.name.localeCompare(b.name))];

export function QuoteCalculator() {
  const id = useId();
  const [fromZip, setFromZip] = useState<string>(BUSINESS.address.zip);
  const [destCountry, setDestCountry] = useState("US");
  const [destPostalCode, setDestPostalCode] = useState("");
  const [weightLb, setWeightLb] = useState("");
  const [lengthIn, setLengthIn] = useState("");
  const [widthIn, setWidthIn] = useState("");
  const [heightIn, setHeightIn] = useState("");
  const [carrierPref, setCarrierPref] = useState<CarrierPreference>("Any");
  const { pending, result, run } = useActionRunner(requestQuote);

  const estimate = useMemo(
    () =>
      estimateShipping({
        fromZip,
        destCountry,
        destPostalCode,
        weightLb: Number(weightLb),
        lengthIn: Number(lengthIn),
        widthIn: Number(widthIn),
        heightIn: Number(heightIn),
        carrierPref,
      }),
    [fromZip, destCountry, destPostalCode, weightLb, lengthIn, widthIn, heightIn, carrierPref],
  );

  function onRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    run(
      { ...objectFromForm(form), fromZip, destCountry, destPostalCode, weightLb, lengthIn, widthIn, heightIn, carrierPref },
      () => form.reset(),
    );
  }

  const isUs = destCountry === "US";
  const packageErrors = PACKAGE_FIELDS.map((name) => fieldError(result, name)).filter(Boolean);

  return (
    <div className="space-y-8">
      <Card className="space-y-5">
        <h2 className="text-xl font-bold text-ink">Package details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${id}-from`} label="Ship from ZIP" required>
            <Input id={`${id}-from`} value={fromZip} onChange={(e) => setFromZip(e.target.value)} inputMode="numeric" maxLength={5} autoComplete="postal-code" />
          </Field>
          <Field id={`${id}-country`} label="Destination country" required>
            <Select id={`${id}-country`} value={destCountry} onChange={(e) => setDestCountry(e.target.value)}>
              {SORTED_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id={`${id}-postal`} label={isUs ? "Destination ZIP" : "Destination postal code (optional)"} required={isUs}>
            <Input id={`${id}-postal`} value={destPostalCode} onChange={(e) => setDestPostalCode(e.target.value)} maxLength={20} autoComplete="off" />
          </Field>
          <Field id={`${id}-carrier`} label="Carrier preference">
            <Select id={`${id}-carrier`} value={carrierPref} onChange={(e) => setCarrierPref(e.target.value as CarrierPreference)}>
              <option value="Any">Any carrier</option>
              {CARRIERS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field id={`${id}-weight`} label="Weight (lb)" required>
            <Input id={`${id}-weight`} value={weightLb} onChange={(e) => setWeightLb(e.target.value)} inputMode="decimal" />
          </Field>
          <Field id={`${id}-length`} label="Length (in)" required>
            <Input id={`${id}-length`} value={lengthIn} onChange={(e) => setLengthIn(e.target.value)} inputMode="decimal" />
          </Field>
          <Field id={`${id}-width`} label="Width (in)" required>
            <Input id={`${id}-width`} value={widthIn} onChange={(e) => setWidthIn(e.target.value)} inputMode="decimal" />
          </Field>
          <Field id={`${id}-height`} label="Height (in)" required>
            <Input id={`${id}-height`} value={heightIn} onChange={(e) => setHeightIn(e.target.value)} inputMode="decimal" />
          </Field>
        </div>
      </Card>

      <section aria-labelledby={`${id}-results`} aria-live="polite" className="space-y-4">
        <h2 id={`${id}-results`} className="text-xl font-bold text-ink">
          Estimated prices
        </h2>
        {estimate.ok ? (
          <>
            <p className="text-ink-muted">
              {estimate.destinationLabel} · billable weight {estimate.billableLb} lb
            </p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {estimate.options.map((option) => (
                <li key={`${option.carrier}-${option.service}`}>
                  <Card className="h-full">
                    <p className="text-sm font-semibold uppercase tracking-wide text-ink-muted">{carrierName(option.carrier)}</p>
                    <p className="text-lg font-bold text-ink">{option.service}</p>
                    <p className="mt-2 text-2xl font-bold text-navy">
                      <span className="text-sm font-semibold text-ink-muted">Estimate </span>
                      {formatCents(option.priceCents)}
                    </p>
                    <p className="text-sm text-ink-muted">Estimated {formatDays(option.minDays, option.maxDays)}</p>
                  </Card>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-ink-muted">{estimate.error}</p>
        )}
        <Notice tone="warning">{DISCLAIMERS.shippingEstimate}</Notice>
      </section>

      <section id="request" aria-labelledby={`${id}-request`} className="scroll-mt-24">
        <Card>
          <h2 id={`${id}-request`} className="text-xl font-bold text-ink">
            Request an exact quote
          </h2>
          <p className="mt-1 text-ink-muted">Send us these package details and our office will reply with a firm price. Please do not include card, bank, Social Security or ITIN numbers.</p>
          <form onSubmit={onRequest} noValidate className="relative mt-4 space-y-4">
            <Honeypot />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={`${id}-name`} label="Name" required error={fieldError(result, "name")}>
                <Input id={`${id}-name`} name="name" autoComplete="name" maxLength={100} required />
              </Field>
              <Field id={`${id}-email`} label="Email" required error={fieldError(result, "email")}>
                <Input id={`${id}-email`} name="email" type="email" autoComplete="email" maxLength={200} required />
              </Field>
              <Field id={`${id}-phone`} label="Phone (optional)" error={fieldError(result, "phone")}>
                <Input id={`${id}-phone`} name="phone" type="tel" autoComplete="tel" maxLength={30} />
              </Field>
            </div>
            {packageErrors.map((message) => (
              <p key={message} role="alert" className="text-sm font-medium text-red-700">
                {message}
              </p>
            ))}
            <ActionNotice result={result} />
            <Button type="submit" disabled={pending}>
              {pending ? "Sending…" : "Request an exact quote"}
            </Button>
          </form>
        </Card>
      </section>
    </div>
  );
}
