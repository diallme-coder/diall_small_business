"use client";

import { useId, type FormEvent } from "react";
import { subscribeToNewsletter } from "@/app/actions/newsletter";
import { Button, Field, Input } from "@/components/ui";
import { ActionNotice, fieldError, objectFromForm, useActionRunner } from "@/components/forms/action-runner";
import { Honeypot } from "@/components/forms/Honeypot";

export function NewsletterForm() {
  const id = useId();
  const { pending, result, run } = useActionRunner(subscribeToNewsletter);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const consent = new FormData(form).get("consent") === "on";
    run({ ...objectFromForm(form), consent }, () => form.reset());
  }

  const consentError = fieldError(result, "consent");

  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-3">
      <Honeypot />
      <Field id={`${id}-email`} label="Email" required error={fieldError(result, "email")}>
        <Input id={`${id}-email`} name="email" type="email" autoComplete="email" maxLength={200} required />
      </Field>
      <div>
        <label className="flex min-h-11 items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            name="consent"
            className="mt-1 size-5 shrink-0 accent-navy"
            aria-invalid={consentError ? true : undefined}
            aria-describedby={consentError ? `${id}-consent-error` : undefined}
          />
          <span>I agree to receive tax and shipping tips and promotions by email. I can unsubscribe at any time.</span>
        </label>
        {consentError && (
          <p id={`${id}-consent-error`} role="alert" className="text-sm font-medium text-red-700">
            {consentError}
          </p>
        )}
      </div>
      <ActionNotice result={result} />
      <Button type="submit" disabled={pending}>
        {pending ? "Subscribing…" : "Subscribe"}
      </Button>
    </form>
  );
}
