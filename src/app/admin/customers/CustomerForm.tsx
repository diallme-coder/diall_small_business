"use client";

import Link from "next/link";
import { BUSINESS } from "@/lib/business";
import { createCustomer, updateCustomer } from "@/app/actions/customers";
import { ActionNotice, fieldError, useActionRunner } from "@/components/forms/action-runner";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";

export type CustomerFormValues = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  whatsapp: boolean;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  preferredLanguage: string;
  notes: string | null;
};

/**
 * Submitted through onSubmit rather than a form `action` so React does not reset
 * the fields when the server returns validation errors.
 */
export function CustomerForm({ customer }: { customer?: CustomerFormValues }) {
  const { pending, result, run } = useActionRunner(customer ? updateCustomer : createCustomer);
  const errorOf = (name: string) => fieldError(result, name);

  function describe(name: string) {
    return errorOf(name) ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {};
  }

  return (
    <form
      className="max-w-3xl space-y-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        run(new FormData(event.currentTarget));
      }}
    >
      {customer && <input type="hidden" name="id" value={customer.id} />}
      <ActionNotice result={result} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="firstName" label="First name" required error={errorOf("firstName")}>
          <Input id="firstName" name="firstName" defaultValue={customer?.firstName} maxLength={60} autoComplete="off" {...describe("firstName")} />
        </Field>
        <Field id="lastName" label="Last name" required error={errorOf("lastName")}>
          <Input id="lastName" name="lastName" defaultValue={customer?.lastName} maxLength={60} autoComplete="off" {...describe("lastName")} />
        </Field>
        <Field id="email" label="Email" hint="Optional. Used to link the customer's online login." error={errorOf("email")}>
          <Input id="email" name="email" type="email" defaultValue={customer?.email ?? ""} maxLength={200} {...describe("email")} />
        </Field>
        <Field id="phone" label="Phone" error={errorOf("phone")}>
          <Input id="phone" name="phone" type="tel" defaultValue={customer?.phone ?? ""} maxLength={30} {...describe("phone")} />
        </Field>
      </div>

      <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
        <input type="checkbox" name="whatsapp" defaultChecked={customer?.whatsapp} className="size-5 accent-navy" />
        This phone number uses WhatsApp
      </label>

      <div className="grid gap-5 sm:grid-cols-6">
        <div className="sm:col-span-6">
          <Field id="addressLine" label="Street address" error={errorOf("addressLine")}>
            <Input id="addressLine" name="addressLine" defaultValue={customer?.addressLine ?? ""} maxLength={200} {...describe("addressLine")} />
          </Field>
        </div>
        <div className="sm:col-span-3">
          <Field id="city" label="City" error={errorOf("city")}>
            <Input id="city" name="city" defaultValue={customer?.city ?? ""} maxLength={80} {...describe("city")} />
          </Field>
        </div>
        <div className="sm:col-span-1">
          <Field id="state" label="State" hint="2 letters" error={errorOf("state")}>
            <Input id="state" name="state" defaultValue={customer?.state ?? ""} maxLength={2} autoCapitalize="characters" {...describe("state")} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field id="zip" label="ZIP code" error={errorOf("zip")}>
            <Input id="zip" name="zip" inputMode="numeric" defaultValue={customer?.zip ?? ""} maxLength={10} {...describe("zip")} />
          </Field>
        </div>
      </div>

      <Field id="preferredLanguage" label="Preferred language" error={errorOf("preferredLanguage")}>
        <Select id="preferredLanguage" name="preferredLanguage" defaultValue={customer?.preferredLanguage ?? BUSINESS.languages[0]} {...describe("preferredLanguage")}>
          {BUSINESS.languages.map((language) => (
            <option key={language} value={language}>{language}</option>
          ))}
        </Select>
      </Field>

      <Field id="notes" label="Staff notes" hint="Up to 1000 characters. Never enter Social Security, ITIN, bank or card numbers." error={errorOf("notes")}>
        <Textarea id="notes" name="notes" rows={4} defaultValue={customer?.notes ?? ""} maxLength={1000} {...describe("notes")} />
      </Field>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving..." : customer ? "Save changes" : "Add customer"}</Button>
        <Link href={customer ? `/admin/customers/${customer.id}` : "/admin/customers"} className="inline-flex min-h-11 items-center px-4 font-semibold text-navy underline">
          Cancel
        </Link>
      </div>
    </form>
  );
}
