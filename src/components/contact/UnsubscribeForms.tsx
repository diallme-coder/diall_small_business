"use client";

import { useId, type FormEvent } from "react";
import { unsubscribeWithEmail, unsubscribeWithToken } from "@/app/actions/newsletter";
import { Button, Field, Input } from "@/components/ui";
import { ActionNotice, fieldError, objectFromForm, useActionRunner } from "@/components/forms/action-runner";

/**
 * One-click unsubscribe for the link in newsletter emails. It is a button, not an automatic
 * action on page load, so email security scanners that open links don't unsubscribe people.
 */
export function UnsubscribeWithTokenButton({ token }: { token: string }) {
  const { pending, result, run } = useActionRunner(unsubscribeWithToken);
  if (result?.ok) return <ActionNotice result={result} />;
  return (
    <div className="space-y-3">
      <Button type="button" disabled={pending} onClick={() => run(token)}>
        {pending ? "Unsubscribing…" : "Unsubscribe me"}
      </Button>
      <ActionNotice result={result} />
    </div>
  );
}

export function UnsubscribeWithEmailForm() {
  const id = useId();
  const { pending, result, run } = useActionRunner(unsubscribeWithEmail);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    run(objectFromForm(form), () => form.reset());
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      <Field id={`${id}-email`} label="Email address" required error={fieldError(result, "email")}>
        <Input id={`${id}-email`} name="email" type="email" autoComplete="email" maxLength={200} required />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Unsubscribing…" : "Unsubscribe"}
      </Button>
      <ActionNotice result={result} />
    </form>
  );
}
