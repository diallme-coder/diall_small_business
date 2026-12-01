"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { AppointmentService } from "@prisma/client";
import { bookAppointment, type BookingConfirmation } from "@/app/actions/appointments";
import { Button, ButtonLink, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { ActionNotice, fieldError, useActionRunner } from "@/components/forms/action-runner";
import { Honeypot } from "@/components/forms/Honeypot";
import { bookingWindow } from "@/lib/appointments";
import { BUSINESS } from "@/lib/business";
import { formatBusinessDateTime } from "@/lib/business-time";
import { APPOINTMENT_SERVICE } from "@/lib/status-display";
import { useAvailableSlots } from "./useAvailableSlots";

type BookingFormProps = { hoursText: string; phone: string; phoneE164: string; services: ReadonlyArray<AppointmentService> };

export function BookingForm({ hoursText, phone, phoneE164, services }: BookingFormProps) {
  const [bookable] = useState(() => bookingWindow(new Date()));
  const [date, setDate] = useState("");
  const { pending, result, run } = useActionRunner(bookAppointment);
  const { slots, error: slotsError, isLoading } = useAvailableSlots(date);

  const errorOf = (id: string) => fieldError(result, id);
  const fieldProps = (id: string) => ({
    id,
    name: id,
    "aria-invalid": errorOf(id) ? true : undefined,
    "aria-describedby": errorOf(id) ? `${id}-error` : undefined,
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(new FormData(event.currentTarget));
  }

  if (result?.ok) {
    return <Confirmation confirmation={result.data as BookingConfirmation} phone={phone} phoneE164={phoneE164} />;
  }

  const noTimes = date !== "" && !isLoading && !slotsError && slots.length === 0;

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <ActionNotice result={result} />

      <Field id="service" label="Service" required error={errorOf("service")}>
        <Select {...fieldProps("service")} required defaultValue="">
          <option value="" disabled>Choose a service</option>
          {services.map((value) => (
            <option key={value} value={value}>{APPOINTMENT_SERVICE[value].label}</option>
          ))}
        </Select>
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label="Name" required error={errorOf("name")} hint="First and last name">
          <Input {...fieldProps("name")} required autoComplete="name" maxLength={120} />
        </Field>
        <Field id="phone" label="Phone" required error={errorOf("phone")}>
          <Input {...fieldProps("phone")} required type="tel" inputMode="tel" autoComplete="tel" maxLength={30} />
        </Field>
      </div>

      <Field id="email" label="Email" required error={errorOf("email")}>
        <Input {...fieldProps("email")} required type="email" autoComplete="email" maxLength={200} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="date" label="Appointment Date" required error={errorOf("date")} hint={`${hoursText}. Up to 60 days ahead.`}>
          <Input
            {...fieldProps("date")}
            required
            type="date"
            min={bookable.min}
            max={bookable.max}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Field
          id="time"
          label="Preferred Time"
          required
          error={errorOf("time") ?? slotsError ?? (noTimes ? "No times are open that day. Please choose another date." : undefined)}
          hint={date ? (isLoading ? "Checking available times…" : "New York time") : "Choose a date first"}
        >
          <Select {...fieldProps("time")} required defaultValue="" disabled={!date || isLoading || slots.length === 0} key={date}>
            <option value="" disabled>Choose a time</option>
            {slots.map((slot) => (
              <option key={slot.time} value={slot.time}>{slot.label}</option>
            ))}
          </Select>
        </Field>
      </div>

      <Field id="language" label="Preferred language" required error={errorOf("language")}>
        <Select {...fieldProps("language")} required defaultValue={BUSINESS.languages[0]}>
          {BUSINESS.languages.map((language) => (
            <option key={language} value={language}>{language}</option>
          ))}
        </Select>
      </Field>

      <Field
        id="notes"
        label="Notes (optional)"
        error={errorOf("notes")}
        hint="Up to 500 characters. Never type Social Security, ITIN, bank or card numbers here."
      >
        <Textarea {...fieldProps("notes")} rows={3} maxLength={500} />
      </Field>

      <Honeypot />

      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Requesting…" : "Request appointment"}
      </Button>
    </form>
  );
}

function Confirmation({ confirmation, phone, phoneE164 }: { confirmation: BookingConfirmation; phone: string; phoneE164: string }) {
  return (
    <Card className="space-y-4" role="status">
      <h2 className="text-2xl font-bold text-ink">Appointment requested</h2>
      <p className="text-lg text-ink">
        {APPOINTMENT_SERVICE[confirmation.service].label} on{" "}
        <strong>{formatBusinessDateTime(new Date(confirmation.startsAtISO))}</strong> (New York time)
      </p>
      <p className="text-ink-muted">
        We will call you to confirm. Until then, your time is held but not final. Need to change it? Call{" "}
        <a className="font-semibold text-navy underline" href={`tel:${phoneE164}`}>{phone}</a>.
      </p>
      <p>
        <Link href="/faq#bring" className="font-semibold text-navy underline">What to bring to your appointment</Link>
      </p>
      <ButtonLink href="/" variant="secondary">Back to home</ButtonLink>
    </Card>
  );
}
