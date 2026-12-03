"use client";

import { useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { saveBusinessSettings } from "@/app/actions/business-settings";
import { Button, Card, Field, Input, Textarea } from "@/components/ui";
import { ActionNotice, fieldError, useActionRunner } from "@/components/forms/action-runner";
import {
  MAX_CLOSED_DATES,
  MAX_PROMOTIONS,
  PRICE_FIELDS,
  PRICE_GROUP_TITLES,
  SERVICE_KEYS,
  SERVICE_LABELS,
  WEEK_ORDER,
  WEEKDAY_NAMES,
  type BusinessProfile,
} from "@/lib/business-profile";

type PriceGroup = keyof BusinessProfile["prices"];
type Promotion = BusinessProfile["promotions"][number];

/** Prices and rates stay as typed text until submit, so a cleared box shows an error instead of turning into 0. */
type FormState = Omit<BusinessProfile, "prices" | "shippingRates"> & { prices: Record<string, string>; shippingRates: Record<RateKey, string> };

const RATE_FIELDS = [
  { direction: "usToNiger", key: "perLb", label: "Price per pound" },
  { direction: "usToNiger", key: "minimum", label: "Minimum per package" },
  { direction: "nigerToUs", key: "perLb", label: "Price per pound" },
  { direction: "nigerToUs", key: "minimum", label: "Minimum per package" },
] as const;
type RateKey = `${(typeof RATE_FIELDS)[number]["direction"]}.${(typeof RATE_FIELDS)[number]["key"]}`;
const RATE_DIRECTION_TITLES = { usToNiger: "United States → Niger", nigerToUs: "Niger → United States" } as const;

const priceKey = (group: string, key: string) => `${group}.${key}`;

type TextOptions = { hint?: string } & Omit<ComponentProps<"input">, "id" | "name" | "value" | "onChange">;

function toFormState(profile: BusinessProfile): FormState {
  const prices: Record<string, string> = {};
  for (const f of PRICE_FIELDS) prices[priceKey(f.group, f.key)] = String((profile.prices[f.group] as Record<string, number>)[f.key]);
  const shippingRates = Object.fromEntries(RATE_FIELDS.map((f) => [`${f.direction}.${f.key}`, String(profile.shippingRates[f.direction][f.key])])) as Record<RateKey, string>;
  return { ...profile, prices, shippingRates };
}

function toSubmission(state: FormState) {
  const prices: Record<string, Record<string, number>> = {};
  for (const f of PRICE_FIELDS) {
    const raw = state.prices[priceKey(f.group, f.key)]?.trim() ?? "";
    (prices[f.group] ??= {})[f.key] = raw === "" ? Number.NaN : Number(raw);
  }
  const num = (raw: string | undefined) => (raw?.trim() ? Number(raw) : Number.NaN);
  const r = state.shippingRates;
  const shippingRates = {
    usToNiger: { perLb: num(r["usToNiger.perLb"]), minimum: num(r["usToNiger.minimum"]) },
    nigerToUs: { perLb: num(r["nigerToUs.perLb"]), minimum: num(r["nigerToUs.minimum"]) },
  };
  // An empty row is a day the admin started to add and abandoned, not an error to show on save.
  return { ...state, prices, shippingRates, closedDates: state.closedDates.filter((d) => d.trim() !== "") };
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-ink">{title}</h2>
        {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      </div>
      {children}
    </Card>
  );
}

export function BusinessSettingsForm({ initial, emailServiceReady }: { initial: BusinessProfile; emailServiceReady: boolean }) {
  const [state, setState] = useState<FormState>(() => toFormState(initial));
  const { pending, result, run } = useActionRunner(saveBusinessSettings);

  const errorOf = (path: string) => fieldError(result, path);
  const invalid = (path: string) => ({
    "aria-invalid": errorOf(path) ? true : undefined,
    "aria-describedby": errorOf(path) ? `${path}-error` : undefined,
  });
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setState((s) => ({ ...s, [key]: value }));
  const setAddress = (key: keyof FormState["address"], value: string) => setState((s) => ({ ...s, address: { ...s.address, [key]: value } }));
  const setDay = (weekday: number, patch: Partial<FormState["weeklyHours"][number]>) =>
    setState((s) => ({ ...s, weeklyHours: s.weeklyHours.map((d, i) => (i === weekday ? { ...d, ...patch } : d)) }));
  const setOffice = (key: keyof FormState["nigerOffice"], value: string) => setState((s) => ({ ...s, nigerOffice: { ...s.nigerOffice, [key]: value } }));
  const setService = (key: (typeof SERVICE_KEYS)[number], on: boolean) => setState((s) => ({ ...s, services: { ...s.services, [key]: on } }));
  const setClosedDate = (index: number, value: string) =>
    setState((s) => ({ ...s, closedDates: s.closedDates.map((d, i) => (i === index ? value : d)) }));
  const setPromotion = (index: number, patch: Partial<Promotion>) =>
    setState((s) => ({ ...s, promotions: s.promotions.map((p, i) => (i === index ? { ...p, ...patch } : p)) }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(toSubmission(state), () => window.scrollTo({ top: 0, behavior: "smooth" }));
  }

  const text = (path: string, label: string, value: string, onChange: (v: string) => void, options: TextOptions = {}) => {
    const { hint, ...inputProps } = options;
    return (
      <Field id={path} label={label} required error={errorOf(path)} hint={hint}>
        <Input id={path} name={path} value={value} onChange={(e) => onChange(e.target.value)} {...invalid(path)} {...inputProps} />
      </Field>
    );
  };

  return (
    <form onSubmit={submit} className="max-w-4xl space-y-6" noValidate>
      <ActionNotice result={result} />

      <Section title="Services" description="Untick a service to hide it from the website, the price list and the booking form. Staff pages and existing records are not affected.">
        <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {SERVICE_KEYS.map((key) => (
            <label key={key} className="flex min-h-11 items-center gap-3 text-ink">
              <input type="checkbox" className="size-5" checked={state.services[key]} onChange={(e) => setService(key, e.target.checked)} />
              <span className={state.services[key] ? "font-semibold" : "text-ink-muted line-through"}>{SERVICE_LABELS[key]}</span>
            </label>
          ))}
        </div>
      </Section>

      <Section title="Staff tools" description="Tools used by staff and admins only. Turning one off hides it for everyone; nothing saved in it is deleted.">
        <label className="flex items-start gap-3 text-ink">
          <input type="checkbox" className="mt-1 size-5" checked={state.workplace} onChange={(e) => set("workplace", e.target.checked)} />
          <span>
            <span className={state.workplace ? "block font-semibold" : "block font-semibold text-ink-muted line-through"}>Workplace</span>
            <span className="block text-sm text-ink-muted">Fill out PDF forms with customer details already in place, save them and update them later. When off, the Workplace tab disappears and its forms cannot be opened, filled or downloaded until it is turned back on.</span>
          </span>
        </label>
      </Section>

      <Section title="Business name">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("name", "Name shown on the website", state.name, (v) => set("name", v), { autoComplete: "organization" })}
          {text("legalName", "Legal name (privacy policy, terms, receipts)", state.legalName, (v) => set("legalName", v))}
        </div>
      </Section>

      <Section title="Contact details">
        <div className="grid gap-4 sm:grid-cols-3">
          {text("phone", "Phone", state.phone, (v) => set("phone", v), { type: "tel", autoComplete: "tel", hint: "10-digit US number" })}
          {text("whatsapp", "WhatsApp number", state.whatsapp, (v) => set("whatsapp", v), { type: "tel", hint: "With country code, e.g. 1 718 555 0142" })}
          {text("email", "Email", state.email, (v) => set("email", v), { type: "email", autoComplete: "email" })}
        </div>
      </Section>

      <Section title="Address" description="Shown on every page, on the map, on receipts and as the sender on shipping labels.">
        <div className="grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-6">{text("address.line1", "Street address", state.address.line1, (v) => setAddress("line1", v), { autoComplete: "address-line1" })}</div>
          <div className="sm:col-span-3">{text("address.city", "City", state.address.city, (v) => setAddress("city", v))}</div>
          <div className="sm:col-span-1">{text("address.state", "State", state.address.state, (v) => setAddress("state", v), { maxLength: 2 })}</div>
          <div className="sm:col-span-2">{text("address.zip", "ZIP code", state.address.zip, (v) => setAddress("zip", v), { inputMode: "numeric", maxLength: 5 })}</div>
        </div>
      </Section>

      <Section title="Opening hours" description="Online booking offers times only inside these hours.">
        <div className="divide-y divide-line">
          {WEEK_ORDER.map((weekday) => {
            const day = state.weeklyHours[weekday]!;
            const name = WEEKDAY_NAMES[weekday];
            const base = `weeklyHours.${weekday}`;
            const dayError = errorOf(`${base}.close`) ?? errorOf(`${base}.open`);
            return (
              <fieldset key={weekday} className="grid items-center gap-3 py-3 sm:grid-cols-[9rem_8rem_1fr]">
                <legend className="sr-only">{name}</legend>
                <span className="font-semibold text-ink">{name}</span>
                <label className="flex min-h-11 items-center gap-2 text-ink">
                  <input type="checkbox" className="size-5" checked={day.closed} onChange={(e) => setDay(weekday, { closed: e.target.checked })} />
                  Closed
                </label>
                {day.closed ? (
                  <span className="text-ink-muted">Closed all day</span>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input type="time" aria-label={`${name} opening time`} className="w-36!" value={day.open} onChange={(e) => setDay(weekday, { open: e.target.value })} {...invalid(`${base}.open`)} />
                    <span className="text-ink-muted">to</span>
                    <Input type="time" aria-label={`${name} closing time`} className="w-36!" value={day.close} onChange={(e) => setDay(weekday, { close: e.target.value })} {...invalid(`${base}.close`)} />
                  </div>
                )}
                {dayError && (
                  <p id={`${base}.close-error`} role="alert" className="text-sm font-medium text-red-700 sm:col-span-3">
                    {name}: {dayError}
                  </p>
                )}
              </fieldset>
            );
          })}
        </div>
      </Section>

      <Section title="Closed days" description="Holidays and other days the whole office is closed. Online booking offers no times on these dates, even when the day is normally open.">
        <ul className="space-y-3">
          {state.closedDates.map((date, index) => (
            <li key={index} className="flex flex-wrap items-end gap-3">
              <Field id={`closedDates.${index}`} label={`Closed day ${index + 1}`} error={errorOf(`closedDates.${index}`)}>
                <Input
                  id={`closedDates.${index}`}
                  type="date"
                  value={date}
                  onChange={(e) => setClosedDate(index, e.target.value)}
                  {...invalid(`closedDates.${index}`)}
                />
              </Field>
              <Button type="button" variant="ghost" size="sm" onClick={() => set("closedDates", state.closedDates.filter((_, i) => i !== index))}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
        {state.closedDates.length < MAX_CLOSED_DATES && (
          <Button type="button" variant="secondary" onClick={() => set("closedDates", [...state.closedDates, ""])}>
            Add a closed day
          </Button>
        )}
      </Section>

      <Section title="Prices" description="“Starting at” prices in whole dollars. Enter 0 to show “No extra fee”.">
        <div className="grid gap-6 sm:grid-cols-2">
          {(Object.keys(PRICE_GROUP_TITLES) as PriceGroup[]).map((group) => (
            <fieldset key={group} className="space-y-3">
              <legend className="mb-2 font-semibold text-ink">{PRICE_GROUP_TITLES[group]}</legend>
              {PRICE_FIELDS.filter((f) => f.group === group).map((f) => {
                const path = `prices.${f.group}.${f.key}`;
                return (
                  <Field key={path} id={path} label={f.label} required error={errorOf(path)}>
                    <div className="flex items-center gap-2">
                      <span aria-hidden="true" className="text-ink-muted">$</span>
                      <Input
                        id={path}
                        inputMode="numeric"
                        className="w-32!"
                        value={state.prices[priceKey(f.group, f.key)] ?? ""}
                        onChange={(e) => setState((s) => ({ ...s, prices: { ...s.prices, [priceKey(f.group, f.key)]: e.target.value } }))}
                        {...invalid(path)}
                      />
                    </div>
                  </Field>
                );
              })}
            </fieldset>
          ))}
        </div>
      </Section>

      <Section title="Shipping: United States ⇄ Niger" description="Rates for the price calculator and new shipments, the Niamey office shown to customers, and status emails.">
        <div className="grid gap-6 sm:grid-cols-2">
          {(["usToNiger", "nigerToUs"] as const).map((direction) => (
            <fieldset key={direction} className="space-y-3">
              <legend className="mb-2 font-semibold text-ink">{RATE_DIRECTION_TITLES[direction]}</legend>
              {RATE_FIELDS.filter((f) => f.direction === direction).map((f) => {
                const path = `shippingRates.${f.direction}.${f.key}`;
                const key = `${f.direction}.${f.key}` as RateKey;
                return (
                  <Field key={path} id={path} label={f.label} required error={errorOf(path)}>
                    <div className="flex items-center gap-2">
                      <span aria-hidden="true" className="text-ink-muted">$</span>
                      <Input
                        id={path}
                        inputMode="decimal"
                        className="w-32!"
                        value={state.shippingRates[key]}
                        onChange={(e) => setState((s) => ({ ...s, shippingRates: { ...s.shippingRates, [key]: e.target.value } }))}
                        {...invalid(path)}
                      />
                    </div>
                  </Field>
                );
              })}
            </fieldset>
          ))}
        </div>
        <fieldset className="grid gap-4 border-t border-line pt-4 sm:grid-cols-6">
          <legend className="mb-2 font-semibold text-ink">Niamey office</legend>
          <div className="sm:col-span-6">{text("nigerOffice.line1", "Address", state.nigerOffice.line1, (v) => setOffice("line1", v), { hint: "Where packages to Niger are picked up and packages to the US are dropped off." })}</div>
          <div className="sm:col-span-3">{text("nigerOffice.city", "City", state.nigerOffice.city, (v) => setOffice("city", v))}</div>
          <div className="sm:col-span-3">{text("nigerOffice.phone", "Phone", state.nigerOffice.phone, (v) => setOffice("phone", v), { type: "tel", hint: "With country code, e.g. +227 20 12 34 56" })}</div>
        </fieldset>
        <label className="flex items-start gap-3 border-t border-line pt-4 text-ink">
          <input type="checkbox" className="mt-1 size-5" checked={state.shippingEmails} onChange={(e) => set("shippingEmails", e.target.checked)} />
          <span>
            <span className="block font-semibold">Allow shipping status emails</span>
            <span className="block text-sm text-ink-muted">
              When this is on, staff see an “Email the customer” box on each shipment update and choose whether to send it. When it is off, no shipping emails are sent.
            </span>
            {!emailServiceReady && (
              <span className="mt-1 block text-sm font-medium text-amber-800">The email service is not connected yet, so no emails can go out until it is set up.</span>
            )}
          </span>
        </label>
      </Section>

      <Section
        title="Promotions"
        description={`Shown in the banner at the top of every page and on the home page, but only between their own start and end dates, so a seasonal offer stops advertising itself. Up to ${MAX_PROMOTIONS}; remove them all to hide both.`}
      >
        <ol className="space-y-4">
          {state.promotions.map((promo, index) => (
            <li key={index} className="space-y-3 rounded-xl border border-line p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-ink">Promotion {index + 1}</span>
                <Button type="button" variant="ghost" size="sm" onClick={() => set("promotions", state.promotions.filter((_, i) => i !== index))}>
                  Remove
                </Button>
              </div>
              {text(`promotions.${index}.title`, "Title", promo.title, (v) => setPromotion(index, { title: v }), { maxLength: 60 })}
              <Field id={`promotions.${index}.text`} label="Details" required error={errorOf(`promotions.${index}.text`)}>
                <Textarea id={`promotions.${index}.text`} rows={2} maxLength={200} value={promo.text} onChange={(e) => setPromotion(index, { text: e.target.value })} {...invalid(`promotions.${index}.text`)} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id={`promotions.${index}.startsOn`}
                  label="First day it shows"
                  error={errorOf(`promotions.${index}.startsOn`)}
                  hint="Leave empty to start showing it right away."
                >
                  <Input
                    id={`promotions.${index}.startsOn`}
                    type="date"
                    value={promo.startsOn}
                    onChange={(e) => setPromotion(index, { startsOn: e.target.value })}
                    {...invalid(`promotions.${index}.startsOn`)}
                  />
                </Field>
                <Field
                  id={`promotions.${index}.endsOn`}
                  label="Last day it shows"
                  error={errorOf(`promotions.${index}.endsOn`)}
                  hint="It disappears by itself after this day. Leave empty to keep it until you remove it."
                >
                  <Input
                    id={`promotions.${index}.endsOn`}
                    type="date"
                    value={promo.endsOn}
                    onChange={(e) => setPromotion(index, { endsOn: e.target.value })}
                    {...invalid(`promotions.${index}.endsOn`)}
                  />
                </Field>
              </div>
            </li>
          ))}
        </ol>
        {state.promotions.length < MAX_PROMOTIONS && (
                      <Button type="button" variant="secondary" onClick={() => set("promotions", [...state.promotions, { title: "", text: "", startsOn: "", endsOn: "" }])}>
            Add a promotion
          </Button>
        )}
      </Section>

      <Section title="Google reviews" description="Paste your Google review link to show the reviews section on the home page. Leave empty to hide it.">
        <Field id="googleReviewsUrl" label="Google review link" error={errorOf("googleReviewsUrl")} hint="Starts with https://, e.g. https://g.page/r/…/review">
          <Input id="googleReviewsUrl" type="url" value={state.googleReviewsUrl} onChange={(e) => set("googleReviewsUrl", e.target.value)} {...invalid("googleReviewsUrl")} />
        </Field>
      </Section>

      <Section title="Sample notice">
        <label className="flex items-start gap-3 text-ink">
          <input type="checkbox" className="mt-1 size-5" checked={state.isSample} onChange={(e) => set("isSample", e.target.checked)} />
          <span>
            <span className="block font-semibold">Show the “sample information” notice</span>
            <span className="block text-sm text-ink-muted">Shows a banner on every page and marks prices as samples. Untick it once the details above are your real ones.</span>
          </span>
        </label>
      </Section>

      <div className="sticky bottom-0 -mx-4 flex items-center gap-4 border-t border-line bg-mist/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        {result && !result.ok && <p className="text-sm font-medium text-red-700">Some fields need attention. They are marked in red.</p>}
      </div>
    </form>
  );
}
