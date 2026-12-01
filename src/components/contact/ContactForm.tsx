"use client";

import { useId, useState, type FormEvent } from "react";
import { sendContactMessage } from "@/app/actions/contact";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ActionNotice, fieldError, objectFromForm, useActionRunner } from "@/components/forms/action-runner";
import { Honeypot } from "@/components/forms/Honeypot";
import { BUSINESS } from "@/lib/business";
import { hasNoSensitiveNumbers, SENSITIVE_NUMBER_MESSAGE } from "@/lib/public-forms";
import { CONTACT_TOPICS, MESSAGE_MAX_LENGTH } from "./contact-options";

export function ContactForm() {
  const id = useId();
  const { pending, result, run } = useActionRunner(sendContactMessage);
  const [localMessageError, setLocalMessageError] = useState<string>();
  const [length, setLength] = useState(0);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = objectFromForm(form);
    if (!hasNoSensitiveNumbers(values.message ?? "")) {
      setLocalMessageError(SENSITIVE_NUMBER_MESSAGE);
      return;
    }
    setLocalMessageError(undefined);
    run(values, () => {
      form.reset();
      setLength(0);
    });
  }

  const messageError = localMessageError ?? fieldError(result, "message");

  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-4">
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
        <Field id={`${id}-topic`} label="Topic" required error={fieldError(result, "topic")}>
          <Select id={`${id}-topic`} name="topic" defaultValue="Taxes">
            {CONTACT_TOPICS.map((topic) => (
              <option key={topic}>{topic}</option>
            ))}
          </Select>
        </Field>
        <Field id={`${id}-language`} label="Preferred language" error={fieldError(result, "language")}>
          <Select id={`${id}-language`} name="language" defaultValue={BUSINESS.languages[0]}>
            {BUSINESS.languages.map((language) => (
              <option key={language}>{language}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field
        id={`${id}-message`}
        label="Message"
        required
        hint={`${length}/${MESSAGE_MAX_LENGTH}. Please do not include Social Security, ITIN, bank or card numbers.`}
        error={messageError}
      >
        <Textarea
          id={`${id}-message`}
          name="message"
          rows={6}
          maxLength={MESSAGE_MAX_LENGTH}
          required
          onChange={(e) => setLength(e.target.value.length)}
          aria-invalid={messageError ? true : undefined}
        />
      </Field>
      <ActionNotice result={result} />
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
